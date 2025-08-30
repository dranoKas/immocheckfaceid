
'use client';

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { Camera, Loader2, User, Mail, ScanFace, ArrowLeft, KeyRound, Upload } from "lucide-react";
import Link from 'next/link';
import { collection, query, where, getDocs, addDoc, getFirestore } from 'firebase/firestore';


import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { Agent } from "@/lib/types";
import { firebaseApp } from '@/lib/firebase';

const MODELS_URL = '/models';

// Déclare faceapi pour TypeScript, puisqu'il est chargé globalement.
declare const faceapi: any;

const formSchema = z.object({
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères." }),
  id: z.string().min(1, { message: "Le matricule est requis." }),
  email: z.string().email({ message: "Veuillez entrer une adresse email valide." }),
});

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Chargement des modèles d'IA...");
  const [modelsLoaded, setModelsLoaded] = useState(false);
  
  const db = getFirestore(firebaseApp);


  useEffect(() => {
    const loadModels = async () => {
      if (typeof faceapi === 'undefined') {
        console.error("face-api.js not loaded, retrying...");
        setStatusMessage("Chargement du moteur IA...");
        setTimeout(loadModels, 500); // Réessaye après 500ms
        return;
      }
      try {
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODELS_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
        ]);
        setModelsLoaded(true);
        setStatusMessage("Veuillez remplir le formulaire et prendre une photo.");
      } catch (error) {
        console.error("Failed to load face-api models", error);
        setStatusMessage("Erreur de chargement des modèles IA.");
        toast({
          variant: "destructive",
          title: "Erreur Modèle IA",
          description: "Impossible de charger les modèles de reconnaissance faciale.",
        });
      }
    };
    loadModels();
  }, [toast]);

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = async () => {
    if (isCameraOn || !modelsLoaded) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraOn(true);
        setCapturedImage(null);
        setStatusMessage("Alignez votre visage et prenez une photo.");
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      toast({
        variant: "destructive",
        title: "Erreur de caméra",
        description: "Impossible d'accéder à la caméra. Veuillez vérifier les autorisations.",
      });
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context) return;
      context.translate(video.videoWidth, 0);
      context.scale(-1, 1);
      context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
      
      const dataUri = canvas.toDataURL('image/jpeg');
      setCapturedImage(dataUri);
      stopCamera();
      setStatusMessage("Photo capturée. Vous pouvez maintenant vous inscrire.");
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUri = e.target?.result as string;
        setCapturedImage(dataUri);
        stopCamera();
        setStatusMessage("Image importée. Vous pouvez maintenant vous inscrire.");
      };
      reader.readAsDataURL(file);
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!capturedImage || !imageRef.current) {
      toast({
        variant: "destructive",
        title: "Photo manquante",
        description: "Veuillez prendre une photo ou importer une image de référence.",
      });
      return;
    }

    if (typeof faceapi === 'undefined') {
      toast({
        variant: "destructive",
        title: "Erreur de librairie",
        description: "La librairie de reconnaissance faciale n'est pas chargée.",
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage("Analyse du visage en cours...");

    try {
      const agentsRef = collection(db, 'agents');
      const q = query(agentsRef, where('id', '==', values.id));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        throw new Error("Un agent avec ce matricule existe déjà.");
      }

      const detection = await faceapi
        .detectSingleFace(imageRef.current, new faceapi.SsdMobilenetv1Options())
        .withFaceLandmarks()
        .withFaceDescriptor();
      
      if (!detection) {
        throw new Error("Aucun visage détecté. Veuillez réessayer avec une photo plus nette et mieux éclairée.");
      }
      
      const facialEncoding = Array.from(detection.descriptor);
      
      const allAgentsSnapshot = await getDocs(agentsRef);
      const existingAgents: Agent[] = allAgentsSnapshot.docs.map(doc => doc.data() as Agent);
      
      if (existingAgents.length > 0) {
        const labeledFaceDescriptors = existingAgents
            .filter(agent => agent.encoding && agent.encoding.length > 0)
            .map(agent => new faceapi.LabeledFaceDescriptors(agent.id, [Float32Array.from(agent.encoding)]));

        if (labeledFaceDescriptors.length > 0) {
            const faceMatcher = new faceapi.FaceMatcher(labeledFaceDescriptors, 0.6);
            const bestMatch = faceMatcher.findBestMatch(detection.descriptor);

            if (bestMatch.label !== 'unknown') {
                const matchedAgent = existingAgents.find(a => a.id === bestMatch.label);
                throw new Error(`Ce visage est déjà enregistré pour l'agent ${matchedAgent?.name} (${matchedAgent?.id}).`);
            }
        }
      }

      setStatusMessage("Visage analysé. Enregistrement en cours...");
      
      // Store the captured image (base64) along with the encoding
      const newAgent: Agent = { ...values, encoding: facialEncoding, photo: capturedImage.split(',')[1] };
      
      await addDoc(agentsRef, newAgent);

      toast({
        title: "Inscription réussie!",
        description: `Bienvenue, ${newAgent.name}. Vous pouvez maintenant vous connecter.`,
      });

      router.push('/login');

    } catch (error) {
      console.error("Registration error:", error);
      const errorMessage = error instanceof Error ? error.message : "Une erreur inconnue est survenue.";
      toast({
        variant: "destructive",
        title: "Échec de l'inscription",
        description: errorMessage,
      });
      setCapturedImage(null);
      setIsProcessing(false);
      setStatusMessage(`Échec. ${errorMessage}`);
    }
  }
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", id: "", email: "" },
  });


  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl md:text-2xl font-headline">Inscription Agent</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/"><ArrowLeft /></Link>
            </Button>
          </div>
          <CardDescription>{statusMessage}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative mb-4 overflow-hidden rounded-lg aspect-video w-full bg-secondary flex items-center justify-center">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className={`object-cover w-full h-full transform -scale-x-100 ${isCameraOn ? 'block' : 'hidden'}`} 
            />
            <img ref={imageRef} src={capturedImage || undefined} alt="Visage capturé" className={`object-cover w-full h-full ${capturedImage ? 'block' : 'hidden'}`} />
            
            {!isCameraOn && !capturedImage && (
               <div className="flex flex-col items-center gap-2 text-muted-foreground">
                {modelsLoaded ? <ScanFace className="w-16 h-16" /> : <Loader2 className="w-16 h-16 animate-spin" />}
                <span>{modelsLoaded ? "En attente de la caméra" : "Chargement des modèles..."}</span>
              </div>
            )}

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-full h-full border-4 border-dashed rounded-xl border-primary/50" style={{width: 'min(66.66%, 256px)', height: 'min(83.33%, 320px)'}} />
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="grid grid-cols-1 gap-2 mb-6 sm:grid-cols-2">
              <Button onClick={isCameraOn ? capturePhoto : startCamera} className="w-full" disabled={isProcessing || !modelsLoaded}>
                <Camera className="w-4 h-4 mr-2" />
                {isCameraOn ? "Prendre Photo" : "Ouvrir Caméra"}
              </Button>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="w-full" disabled={isProcessing || !modelsLoaded}>
                <Upload className="w-4 h-4 mr-2" />
                Importer Image
              </Button>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg" />
          </div>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control} name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom Complet</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Jean Dupont" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control} name="id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Matricule</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="AGENT007" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control} name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="jean.dupont@email.com" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={!capturedImage || isProcessing || !modelsLoaded}>
                {isProcessing ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enregistrement...</>
                ) : ( "S'inscrire" )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
