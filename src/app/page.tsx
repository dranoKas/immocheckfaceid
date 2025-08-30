
'use client';

import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogIn, UserPlus, ScanFace, Shield, Terminal as TerminalIcon } from "lucide-react";
import Link from "next/link";
import { Skeleton } from '@/components/ui/skeleton';
import Image from 'next/image';

export default function Home() {
  const [isTerminalRegistered, setIsTerminalRegistered] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // localStorage is only available on the client side.
    const terminalId = localStorage.getItem('terminalId');
    if (terminalId) {
      setIsTerminalRegistered(true);
    }
    setLoading(false);
  }, []);

  const renderActionCards = () => {
    if (loading) {
      return (
        <>
          <Skeleton className="w-full h-48" />
          <Skeleton className="w-full h-48" />
          <Skeleton className="w-full h-48" />
        </>
      );
    }
    
    if (isTerminalRegistered) {
      return (
        <>
          <Card className="transition-shadow hover:shadow-xl">
            <CardHeader>
            <CardTitle className="flex items-center gap-3 font-headline">
                <UserPlus className="text-primary" />
                <span>Nouvel Agent?</span>
            </CardTitle>
            <CardDescription>
                Créez votre profil et enregistrez votre visage pour une authentification future.
            </CardDescription>
            </CardHeader>
            <CardContent>
            <Button asChild className="w-full">
                <Link href="/register">S'inscrire Maintenant</Link>
            </Button>
            </CardContent>
          </Card>
          <Card className="transition-shadow hover:shadow-xl">
            <CardHeader>
            <CardTitle className="flex items-center gap-3 font-headline">
                <LogIn className="text-primary" />
                <span>Déjà Inscrit?</span>
            </CardTitle>
            <CardDescription>
                Connectez-vous instantanément en scannant votre visage.
            </CardDescription>
            </CardHeader>
            <CardContent>
            <Button asChild className="w-full">
                <Link href="/login">Se Connecter</Link>
            </Button>
            </CardContent>
          </Card>
          <Card className="transition-shadow hover:shadow-xl bg-secondary">
            <CardHeader>
            <CardTitle className="flex items-center gap-3 font-headline">
                <Shield className="text-primary" />
                <span>Zone Admin</span>
            </CardTitle>
            <CardDescription>
                Consulter la liste des agents et l'historique des pointages.
            </CardDescription>
            </CardHeader>
            <CardContent>
            <Button asChild className="w-full" variant="outline">
                <Link href="/dashboard/admin">Tableau de Bord</Link>
            </Button>
            </CardContent>
          </Card>
        </>
      );
    }
    
    return null;
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="sticky top-0 z-10 w-full p-4 border-b bg-background/95 backdrop-blur-sm">
        <div className="container flex items-center justify-between max-w-6xl mx-auto">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/logo.png" alt="Immorose Logo" width={140} height={40} className="object-contain" />
            </Link>
        </div>
      </header>
      <main className="flex flex-col items-center justify-center flex-1 w-full px-4 text-center">
        
        <div className="grid items-start w-full max-w-6xl gap-8 py-12 md:grid-cols-2 lg:gap-12">
            <div className="text-center md:text-left">
                <ScanFace className="hidden w-24 h-24 mx-auto mb-4 text-accent md:mx-0 md:block" />
                <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl font-headline">
                    Immo attendance checker, simplifié et sécurisé.
                </h2>
                <p className="mt-4 text-lg text-muted-foreground">
                    Accédez à votre compte rapidement grâce à notre technologie de reconnaissance faciale de pointe. Plus besoin de mots de passe.
                </p>
            </div>

            <div className="grid w-full grid-cols-1 gap-6">
              {renderActionCards()}

               <Card className="transition-shadow hover:shadow-xl bg-secondary">
                  <CardHeader>
                  <CardTitle className="flex items-center gap-3 font-headline">
                      <TerminalIcon className="text-primary" />
                      <span>Configuration</span>
                  </CardTitle>
                  <CardDescription>
                    {loading ? "Chargement..." : isTerminalRegistered 
                      ? "Gérer la configuration de ce terminal."
                      : "Ce terminal doit être configuré avant toute utilisation."}
                  </CardDescription>
                  </CardHeader>
                  <CardContent>
                  <Button asChild className="w-full" variant="outline">
                      <Link href="/register-terminal">Configurer Terminal</Link>
                  </Button>
                  </CardContent>
              </Card>
            </div>
        </div>
      </main>
      <footer className="w-full p-6 text-sm text-center text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} Immorose. Tous droits réservés.</p>
      </footer>
    </div>
  );
}
