
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from "react-hook-form";
import Link from 'next/link';
import { ArrowLeft, User, CalendarClock, Trash2, ArrowUpDown, Pencil, Loader2, Printer, LogIn, LogOut, Terminal } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { collection, onSnapshot, getFirestore, deleteDoc, doc, updateDoc, query as firestoreQuery, orderBy, where, getDocs } from 'firebase/firestore';
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";


import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Agent, Attendance } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { firebaseApp } from '@/lib/firebase';
import { ScrollArea } from '@/components/ui/scroll-area';

const editFormSchema = z.object({
  name: z.string().min(2, { message: "Le nom doit contenir au moins 2 caractères." }),
  email: z.string().email({ message: "Veuillez entrer une adresse email valide." }),
});


export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [agentToEdit, setAgentToEdit] = useState<Agent | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const [sortConfig, setSortConfig] = useState<{ key: keyof Attendance; direction: 'asc' | 'desc' }>({ key: 'checkIn', direction: 'desc' });
  
  const db = getFirestore(firebaseApp);

  const form = useForm<z.infer<typeof editFormSchema>>({
    resolver: zodResolver(editFormSchema),
    defaultValues: { name: "", email: "" },
  });

  useEffect(() => {
    if (agentToEdit) {
      form.reset({
        name: agentToEdit.name,
        email: agentToEdit.email,
      });
    }
  }, [agentToEdit, form]);

  useEffect(() => {
    setLoading(true);
    
    const agentsUnsub = onSnapshot(collection(db, 'agents'), (snapshot) => {
      const fetchedAgents = snapshot.docs.map(doc => ({ ...doc.data(), docId: doc.id }) as Agent);
      setAgents(fetchedAgents);
      setLoading(false);
    }, (error) => {
      console.error("Failed to fetch agents", error);
      toast({ title: "Erreur", description: "Impossible de charger les agents.", variant: "destructive" });
      setLoading(false);
    });

    const attendancesQuery = firestoreQuery(collection(db, 'attendances'), orderBy('checkIn', 'desc'));
    const attendancesUnsub = onSnapshot(attendancesQuery, (snapshot) => {
      const fetchedAttendances = snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          ...data,
          id: doc.id, 
          checkIn: data.checkIn?.toDate(),
          checkOut: data.checkOut?.toDate(),
        } as Attendance;
      });
      setAttendances(fetchedAttendances);
    }, (error) => {
      console.error("Failed to fetch attendances", error);
      toast({ title: "Erreur", description: "Impossible de charger les pointages.", variant: "destructive" });
    });

    return () => {
      agentsUnsub();
      attendancesUnsub();
    };
  }, [db, toast]);
  
  const handleDeleteAgent = async (agent: Agent) => {
    if (!agent.docId) {
        toast({ title: "Erreur", description: "ID de document de l'agent manquant.", variant: "destructive" });
        return;
    }

    try {
      await deleteDoc(doc(db, "agents", agent.docId));
      toast({
        title: "Agent supprimé",
        description: `L'agent ${agent.name} a été supprimé de la base de données.`,
      });
    } catch (error) {
       toast({
        variant: "destructive",
        title: "Erreur",
        description: "La suppression de l'agent a échoué.",
      });
    }
  };

  const handleUpdateAgent = async (values: z.infer<typeof editFormSchema>) => {
    if (!agentToEdit || !agentToEdit.docId) {
       toast({ title: "Erreur", description: "Aucun agent sélectionné pour la mise à jour.", variant: "destructive" });
       return;
    }
    setIsUpdating(true);
    try {
        const agentDocRef = doc(db, 'agents', agentToEdit.docId);
        await updateDoc(agentDocRef, {
            name: values.name,
            email: values.email,
        });
        
        toast({
            title: "Mise à jour réussie",
            description: `Les informations de ${values.name} ont été mises à jour.`,
        });
        setIsEditModalOpen(false);
        setAgentToEdit(null);
    } catch (error) {
        console.error("Update error: ", error);
        toast({
            title: "Erreur de mise à jour",
            description: "Impossible de sauvegarder les modifications.",
            variant: "destructive",
        });
    } finally {
        setIsUpdating(false);
    }
  };

  const sortedAttendances = useMemo(() => {
    let sortableItems = [...attendances];
    sortableItems.sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      
      let comparison = 0;
      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;
      
      if (aValue > bValue) {
        comparison = 1;
      } else if (aValue < bValue) {
        comparison = -1;
      }
      
      return sortConfig.direction === 'asc' ? comparison : comparison * -1;
    });
    return sortableItems;
  }, [attendances, sortConfig]);

  const requestSort = (key: keyof Attendance) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };
  
  const handlePrint = () => {
    window.print();
  }


  return (
    <div className="min-h-screen p-2 md:p-4 bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6 no-print">
          <h1 className="text-2xl md:text-3xl font-bold font-headline">Tableau de Bord Admin</h1>
          <Button variant="ghost" size="icon" asChild>
            <Link href="/"><ArrowLeft /></Link>
          </Button>
        </div>

        <Tabs defaultValue="attendances">
          <TabsList className="grid w-full grid-cols-2 no-print">
            <TabsTrigger value="attendances"><CalendarClock className="w-4 h-4 mr-2" />Pointages</TabsTrigger>
            <TabsTrigger value="agents"><User className="w-4 h-4 mr-2" />Agents</TabsTrigger>
          </TabsList>
          
          <TabsContent value="attendances">
             <div id="attendances-printable">
              <Card>
                <CardHeader>
                  <CardTitle>Historique des Pointages</CardTitle>
                  <CardDescription className="no-print">
                    Liste de toutes les présences enregistrées.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-end mb-4 gap-2 no-print">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline">
                          <ArrowUpDown className="w-4 h-4 mr-2" />
                          Trier par
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => requestSort('checkIn')}>
                          Date
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => requestSort('agentName')}>
                          Nom
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                     <Button variant="outline" onClick={handlePrint}>
                        <Printer className="w-4 h-4 mr-2" />
                        Imprimer
                      </Button>
                  </div>
                  <ScrollArea className="w-full whitespace-nowrap">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Agent</TableHead>
                          <TableHead>Matricule</TableHead>
                          <TableHead><div className="flex items-center gap-1"><LogIn className="w-4 h-4"/> Arrivée</div></TableHead>
                          <TableHead><div className="flex items-center gap-1"><LogOut className="w-4 h-4"/> Sortie</div></TableHead>
                          <TableHead><div className="flex items-center gap-1"><Terminal className="w-4 h-4"/> Terminal</div></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loading ? (
                          <TableRow><TableCell colSpan={5} className="h-24 text-center">Chargement...</TableCell></TableRow>
                        ) : sortedAttendances.length > 0 ? (
                          sortedAttendances.map((att) => (
                            <TableRow key={att.id}>
                              <TableCell className="font-medium">{att.agentName}</TableCell>
                              <TableCell>{att.agentId}</TableCell>
                              <TableCell>
                                {att.checkIn ? format(new Date(att.checkIn as Date), "d MMM yyyy, HH:mm:ss", { locale: fr }) : 'N/A'}
                              </TableCell>
                               <TableCell>
                                {att.checkOut ? format(new Date(att.checkOut as Date), "d MMM yyyy, HH:mm:ss", { locale: fr }) : 'N/A'}
                              </TableCell>
                               <TableCell className="truncate" style={{maxWidth: '150px'}} title={att.terminalId}>{att.terminalId ?? 'N/A'}</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={5} className="h-24 text-center">Aucun pointage enregistré.</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </CardContent>
              </Card>
             </div>
          </TabsContent>
          
          <TabsContent value="agents">
            <Card>
              <CardHeader>
                <CardTitle>Liste des Agents</CardTitle>
                <CardDescription>
                  Aperçu de tous les agents enregistrés dans le système.
                </CardDescription>
              </CardHeader>
              <CardContent>
                 <ScrollArea className="w-full whitespace-nowrap">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nom</TableHead>
                        <TableHead>Matricule</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow><TableCell colSpan={4} className="h-24 text-center">Chargement...</TableCell></TableRow>
                      ) : agents.length > 0 ? (
                        agents.map((agent) => (
                          <TableRow key={agent.id}>
                            <TableCell className="font-medium">{agent.name}</TableCell>
                            <TableCell>{agent.id}</TableCell>
                            <TableCell>{agent.email}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Dialog open={isEditModalOpen && agentToEdit?.id === agent.id} onOpenChange={(isOpen) => { if(!isOpen) { setAgentToEdit(null);} setIsEditModalOpen(isOpen);}}>
                                  <DialogTrigger asChild>
                                    <Button variant="ghost" size="icon" onClick={() => setAgentToEdit(agent)}>
                                      <Pencil className="w-4 h-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="sm:max-w-[425px]">
                                    <DialogHeader>
                                      <DialogTitle>Modifier l'agent</DialogTitle>
                                      <DialogDescription>
                                        Mettez à jour les informations de {agentToEdit?.name}.
                                      </DialogDescription>
                                    </DialogHeader>
                                    <Form {...form}>
                                        <form onSubmit={form.handleSubmit(handleUpdateAgent)} className="space-y-4 py-4">
                                            <FormField control={form.control} name="name" render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Nom</FormLabel>
                                                    <FormControl><Input {...field} /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )} />
                                            <FormField control={form.control} name="email" render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Email</FormLabel>
                                                    <FormControl><Input {...field} /></FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )} />
                                            <DialogFooter>
                                                <DialogClose asChild>
                                                    <Button type="button" variant="secondary">Annuler</Button>
                                                </DialogClose>
                                                <Button type="submit" disabled={isUpdating}>
                                                    {isUpdating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                                    Sauvegarder
                                                </Button>
                                            </DialogFooter>
                                        </form>
                                    </Form>
                                  </DialogContent>
                                </Dialog>

                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Cette action est irréversible. L'agent "{agent.name}" sera définitivement supprimé. Son historique de pointage sera conservé.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteAgent(agent)}
                                        className="bg-destructive hover:bg-destructive/90"
                                      >
                                        Supprimer
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow><TableCell colSpan={4} className="h-24 text-center">Aucun agent enregistré.</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                 </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
