
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, ScanFace, ShieldCheck, ShieldX, Clock as ClockIcon, Camera, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import type { FaceMatcher } from 'face-api.js';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp, getFirestore, Timestamp } from 'firebase/firestore';
import { startOfDay, endOfDay } from 'date-fns';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import type { Agent, Attendance } from '@/lib/types';
import { firebaseApp } from '@/lib/firebase';
import { isWithinServiceHours } from '@/lib/time';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Clock } from '@/components/ui/clock';

const MODELS_URL = '/models';

declare const faceapi: any;

type ScanStatus = 'idle' | 'initializing' | 'scanning' | 'detecting' | 'success' | 'failure' | 'processing';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [statusMessage, setStatusMessage] = useState("Prêt à scanner.");
  const [finalMessage, setFinalMessage] = useState<{ title: string; description: string; photo?: string; } | null>(null);
  const [terminalId, setTerminalId] = useState<string | null>(null);
  const [storedAgents, setStoredAgents] = useState<Agent[]>([]);

  const db = getFirestore(firebaseApp);

  useEffect(() => {
    const storedTerminalId = localStorage.getItem('terminalId');
    if (!storedTerminalId) {
      toast({
        variant: 'destructive',
        title: 'Terminal non configuré',
        description: 'Veuillez configurer ce terminal avant de pouvoir pointer.',
        duration: 5000,
      });
      router.replace('/register-terminal');
    } else {
      setTerminalId(storedTerminalId);
    }
  }, [router, toast]);

  const stopAnalysis = useCallback((resetState = true) => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    if(resetState){
      setIsCameraReady(false);
      setScanStatus('idle');
      setStatusMessage("Prêt à scanner.");
    }
  }, []);

  useEffect(() => {
    const loadDependencies = async () => {
      if (typeof faceapi === 'undefined') {
        setTimeout(loadDependencies, 500);
        return;
      }
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
        ]);
        setModelsLoaded(true);
        
        const agentsRef = collection(db, 'agents');
        const querySnapshot = await getDocs(agentsRef);
        const agents = querySnapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id }) as Agent);
        setStoredAgents(agents);

      } catch (error) {
        console.error("Failed to load face-api models or agents", error);
        setStatusMessage("Erreur de chargement des modèles IA ou des agents.");
        setScanStatus('failure');
      }
    };
    loadDependencies();
    
    // Cleanup on component unmount
    return () => stopAnalysis();
  }, [stopAnalysis, db]);


  const resetForNextScan = useCallback(() => {
    stopAnalysis();
    setFinalMessage(null);
    setTimeout(() => {
       setScanStatus('idle');
       setStatusMessage("Prêt à scanner.");
    }, 500); // Small delay to allow camera to fully stop
  }, [stopAnalysis]);


  const handleSuccessfulScan = async (agent: Agent) => {
    stopAnalysis(false); // Stop analysis but don't reset state yet
    setScanStatus('processing');
    setStatusMessage(`Visage reconnu: ${agent.name}. Traitement...`);
    
    try {
        const { isWithin, message } = isWithinServiceHours(new Date());
        if (!isWithin) {
            setFinalMessage({ title: "Hors des heures de service", description: message, photo: agent.photo });
            setScanStatus('failure');
            setStatusMessage("Hors des heures de service.");
            setTimeout(resetForNextScan, 4000);
            return;
        }

        const attendancesRef = collection(db, 'attendances');
        const todayStart = startOfDay(new Date());
        const todayEnd = endOfDay(new Date());
        
        const q = query(
          attendancesRef, 
          where('agentId', '==', agent.id),
          where('checkIn', '>=', Timestamp.fromDate(todayStart)),
          where('checkIn', '<=', Timestamp.fromDate(todayEnd))
        );

        const attendanceSnapshot = await getDocs(q);
        const now = serverTimestamp();
        
        if (attendanceSnapshot.empty) {
            // Check-in
            await addDoc(attendancesRef, {
                agentId: agent.id,
                agentName: agent.name,
                checkIn: now,
                checkOut: null,
                terminalId: terminalId,
            });
            const arrivalTime = new Date().toLocaleTimeString('fr-FR');
            setFinalMessage({ title: `Bon arrivé, ${agent.name}!`, description: `Heure d'arrivée: ${arrivalTime}`, photo: agent.photo });
        
        } else {
            const attendanceDoc = attendanceSnapshot.docs[0];
            const attendanceData = attendanceDoc.data() as Attendance;

            if (!attendanceData.checkOut) {
                // Check-out
                await updateDoc(doc(db, 'attendances', attendanceDoc.id), { 
                    checkOut: now,
                    terminalId: terminalId, // Can also update terminalId on checkout
                });
                const departureTime = new Date().toLocaleTimeString('fr-FR');
                setFinalMessage({ title: `Au revoir, ${agent.name}!`, description: `Heure de sortie: ${departureTime}`, photo: agent.photo });
            } else {
                // Already checked-in and out
                setFinalMessage({ title: "Déjà pointé aujourd'hui", description: `${agent.name}, vous avez déjà enregistré votre arrivée et votre sortie.`, photo: agent.photo });
            }
        }
        setScanStatus('success');
    } catch(error) {
        console.error("Error processing attendance: ", error);
        setStatusMessage("Erreur lors de l'enregistrement du pointage.");
        setScanStatus('failure');
        setFinalMessage({ title: "Erreur de pointage", description: "Impossible de communiquer avec la base de données."});
    } finally {
        setTimeout(resetForNextScan, 4000); // Show message for 4 seconds then reset
    }
  };

  const startContinuousScan = useCallback(async () => {
    if (!videoRef.current || typeof faceapi === 'undefined' || !isCameraReady || storedAgents.length === 0) {
        setStatusMessage("Les profils agents ne sont pas prêts.");
        setScanStatus('failure');
        return;
    }
    
    setScanStatus('detecting');
    setStatusMessage("Recherche des profils...");
    
    const labeledFaceDescriptors = storedAgents
        .filter(agent => agent.encoding && agent.encoding.length > 0)
        .map((agent) => new faceapi.LabeledFaceDescriptors(agent.id, [Float32Array.from(agent.encoding)]));
    
    if (labeledFaceDescriptors.length === 0) {
      setStatusMessage("Aucun profil facial valide trouvé.");
      setScanStatus('failure');
      return;
    }
    
    const faceMatcher = new faceapi.FaceMatcher(labeledFaceDescriptors, 0.6);

    setStatusMessage("Veuillez regarder la caméra.");

    intervalRef.current = setInterval(async () => {
      if (!videoRef.current || !videoRef.current.srcObject) return;

      const detections = await faceapi.detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (detections.length > 0) {
        setStatusMessage("Visage détecté, vérification...");
        const bestMatch = faceMatcher.findBestMatch(detections[0].descriptor);
        
        if (bestMatch.label !== 'unknown') {
          const agentId = bestMatch.label;
          const matchedAgentData = storedAgents.find(agent => agent.id === agentId);

          if(matchedAgentData) {
            // Stop interval immediately
            if (intervalRef.current) clearInterval(intervalRef.current);
            handleSuccessfulScan(matchedAgentData);
          }
        } else {
          setStatusMessage("Visage non reconnu. Réessayez.");
        }
      } else {
        setStatusMessage("Positionnez votre visage dans le cadre.");
      }
    }, 1000);
  }, [isCameraReady, db, handleSuccessfulScan, storedAgents]);

  const handleScanButtonClick = async () => {
    if (!terminalId) {
        toast({ title: "Terminal non configuré", description: "Ce terminal doit être configuré avant utilisation.", variant: "destructive" });
        return;
    }
    if (!modelsLoaded) {
        toast({ title: "Veuillez patienter", description: "Le moteur d'IA n'est pas encore prêt.", variant: "destructive" });
        return;
    }
    if(storedAgents.length === 0) {
      toast({ title: "Aucun agent", description: "Aucun agent n'est enregistré dans le système.", variant: "destructive" });
      return;
    }

    setScanStatus('initializing');
    setStatusMessage("Initialisation de la caméra...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          setIsCameraReady(true);
          setScanStatus('scanning');
        }
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      setStatusMessage("Impossible d'accéder à la caméra.");
      setScanStatus('failure');
    }
  };

  useEffect(() => {
    if (scanStatus === 'scanning' && isCameraReady) {
        startContinuousScan();
    }
  }, [scanStatus, isCameraReady, startContinuousScan]);

  const getStatusIcon = () => {
    switch (scanStatus) {
      case 'success': return <ShieldCheck className="w-12 h-12 text-green-500" />;
      case 'failure': return <ShieldX className="w-12 h-12 text-destructive" />;
      case 'scanning':
      case 'detecting': return <ScanFace className="w-12 h-12 text-primary animate-pulse" />;
      case 'initializing':
      case 'processing': return <Loader2 className="w-12 h-12 text-primary animate-spin" />;
      case 'idle':
      default: return <Camera className="w-12 h-12 text-primary" />;
    }
  };

  if (finalMessage) {
    return (
       <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
        <Card className="w-full max-w-md text-center shadow-2xl animate-in fade-in zoom-in-95">
          <CardHeader>
             { finalMessage.photo && <img src={`data:image/jpeg;base64,${finalMessage.photo}`} alt="Agent" className="w-24 h-24 mx-auto mb-4 rounded-full" /> }
            <CardTitle className="text-2xl font-headline">{finalMessage.title}</CardTitle>
            <CardDescription>{finalMessage.description}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (!terminalId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl md:text-2xl font-headline">Terminal non configuré</CardTitle>
             <CardDescription>
              Ce terminal doit être enregistré avant de pouvoir être utilisé pour le pointage.
            </CardDescription>
          </CardHeader>
          <CardContent>
             <Alert variant="destructive">
                <AlertTriangle className="w-4 h-4" />
                <AlertTitle>Action requise</AlertTitle>
                <AlertDescription>
                Veuillez demander à un administrateur de configurer ce terminal.
                </AlertDescription>
            </Alert>
            <Button asChild className="w-full mt-4">
              <Link href="/register-terminal">Aller à la configuration</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }


  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl md:text-2xl font-headline">Pointage Facial</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/"><ArrowLeft /></Link>
            </Button>
          </div>
          <CardDescription>
            Cliquez sur le bouton pour démarrer le scan.
          </CardDescription>
           <Alert variant="default" className="mt-4">
              <ClockIcon className="w-4 h-4" />
              <AlertTitle>Heure de Référence (GMT+1)</AlertTitle>
              <AlertDescription>
                <Clock />
              </AlertDescription>
            </Alert>
        </CardHeader>
        <CardContent>
          <div className="relative mb-4 overflow-hidden rounded-lg aspect-video w-full bg-secondary flex items-center justify-center">
            <video ref={videoRef} autoPlay playsInline muted className={`object-cover w-full h-full transform -scale-x-100 ${isCameraReady ? 'block' : 'hidden'}`} />
            
             {!isCameraReady && (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Camera className="w-16 h-16" />
                <span>En attente de la caméra</span>
              </div>
            )}

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-full h-full border-4 border-dashed rounded-xl border-primary/50" style={{width: 'min(66.66%, 256px)', height: 'min(83.33%, 320px)'}}/>
            </div>
          </div>
          
          <div className="flex flex-col items-center gap-4">
              <div className="flex items-center gap-4 p-2 rounded-lg min-h-16 bg-secondary">
                 {getStatusIcon()}
                 <p className="font-medium text-secondary-foreground">{statusMessage}</p>
              </div>

              <Button 
                onClick={handleScanButtonClick} 
                disabled={!modelsLoaded || (scanStatus !== 'idle' && scanStatus !== 'failure')}
                className="w-full"
              >
                {modelsLoaded ? (
                  <>
                  <ScanFace className="w-4 h-4 mr-2" />
                  Scanner le visage
                  </>
                ) : (
                  <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Chargement des modèles IA...
                  </>
                )}
              </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
