
'use client';

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Loader2, ArrowLeft, Terminal, MapPin, Building, Smartphone, Save } from "lucide-react";
import Link from 'next/link';
import { collection, addDoc, getFirestore, serverTimestamp, getDocs, query, where } from 'firebase/firestore';

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { firebaseApp } from '@/lib/firebase';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Terminal as TerminalType } from "@/lib/types";

const formSchema = z.object({
  sitename: z.string().min(2, { message: "Le nom du site doit contenir au moins 2 caractères." }),
  localisation: z.string().min(2, { message: "La localisation est requise." }),
  terminaltype: z.enum(['phone', 'tablet', 'other'], { required_error: "Le type de terminal est requis." }),
  os: z.enum(['android', 'ios', 'windows', 'linux', 'macos', 'other'], { required_error: "Le système d'exploitation est requis." }),
  model: z.string().min(2, { message: "Le modèle est requis." }),
});

export default function RegisterTerminalPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [existingTerminalId, setExistingTerminalId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const db = getFirestore(firebaseApp);

  useEffect(() => {
    const terminalId = localStorage.getItem('terminalId');
    setExistingTerminalId(terminalId);
    setLoading(false);
  }, []);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sitename: "",
      localisation: "",
      model: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsProcessing(true);
    try {
      const newTerminalData = {
        ...values,
        date_installation: serverTimestamp(),
      };

      const terminalsRef = collection(db, 'terminals');
      const docRef = await addDoc(terminalsRef, newTerminalData);

      const terminalId = docRef.id;
      localStorage.setItem('terminalId', terminalId);
      setExistingTerminalId(terminalId);

      toast({
        title: "Terminal enregistré!",
        description: `Ce terminal a été configuré avec l'ID: ${terminalId}`,
      });

      router.push('/login');

    } catch (error) {
      console.error("Terminal registration error:", error);
      const errorMessage = error instanceof Error ? error.message : "Une erreur inconnue est survenue.";
      toast({
        variant: "destructive",
        title: "Échec de l'enregistrement",
        description: errorMessage,
      });
    } finally {
        setIsProcessing(false);
    }
  }

  const handleResetTerminal = () => {
    localStorage.removeItem('terminalId');
    setExistingTerminalId(null);
    toast({
        title: "Terminal réinitialisé",
        description: "Vous pouvez maintenant configurer ce terminal à nouveau."
    });
  }

  if (loading) {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
        </div>
    )
  }

  if (existingTerminalId) {
    return (
         <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
            <Card className="w-full max-w-md shadow-2xl">
                <CardHeader>
                    <CardTitle className="flex items-center gap-3 font-headline">
                        <Terminal className="text-primary" />
                        <span>Terminal Déjà Configuré</span>
                    </CardTitle>
                    <CardDescription>
                        Cet appareil est déjà enregistré comme terminal de pointage.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="p-4 text-sm font-medium text-center break-all rounded-md bg-secondary">
                        ID du Terminal: <br /> <span className="font-bold">{existingTerminalId}</span>
                    </p>
                     <Button asChild className="w-full">
                        <Link href="/login">Aller au Pointage</Link>
                    </Button>
                    <Button onClick={handleResetTerminal} variant="destructive" className="w-full">
                        Réinitialiser et Configurer à Nouveau
                    </Button>
                     <Button asChild variant="outline" className="w-full">
                        <Link href="/">Retour à l'accueil</Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
  }


  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-2 sm:p-4 bg-background">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl md:text-2xl font-headline">Configurer le Terminal</CardTitle>
            <Button variant="ghost" size="icon" asChild>
              <Link href="/"><ArrowLeft /></Link>
            </Button>
          </div>
          <CardDescription>Entrez les informations de ce terminal pour l'enregistrer dans le système.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="sitename" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom du Site / Agence</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Agence Principale" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField control={form.control} name="localisation" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Localisation</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Cotonou, Bénin" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField control={form.control} name="model" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Modèle de l'appareil</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Samsung Galaxy Tab S9" {...field} className="pl-10" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField control={form.control} name="terminaltype" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type de Terminal</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Sélectionnez un type..." />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="phone">Téléphone</SelectItem>
                            <SelectItem value="tablet">Tablette</SelectItem>
                            <SelectItem value="other">Autre</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField control={form.control} name="os" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Système d'exploitation</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Sélectionnez un OS..." />
                            </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                            <SelectItem value="android">Android</SelectItem>
                            <SelectItem value="ios">iOS</SelectItem>
                             <SelectItem value="windows">Windows</SelectItem>
                             <SelectItem value="linux">Linux</SelectItem>
                             <SelectItem value="macos">macOS</SelectItem>
                            <SelectItem value="other">Autre</SelectItem>
                        </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isProcessing}>
                {isProcessing ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enregistrement...</>
                ) : ( <><Save className="w-4 h-4 mr-2" /> Enregistrer ce Terminal</> )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
