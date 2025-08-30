'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut as LogOutIcon, Hash as HashIcon, Mail as MailIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Agent } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardPage() {
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const agentData = sessionStorage.getItem('loggedInAgent');
      if (agentData) {
        setAgent(JSON.parse(agentData));
      } else {
        router.replace('/login');
      }
    } catch (error) {
        console.error("Failed to parse agent data, redirecting to login.");
        router.replace('/login');
    } finally {
        setLoading(false);
    }
  }, [router]);

  const handleLogout = () => {
    sessionStorage.removeItem('loggedInAgent');
    router.replace('/');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4 bg-background">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
             <Skeleton className="w-24 h-24 mx-auto rounded-full" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-6 mx-auto w-40" />
              <Skeleton className="h-4 mx-auto w-48" />
              <Skeleton className="h-4 mx-auto w-32" />
            </div>
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!agent) {
    return null;
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-background">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="items-center text-center">
            <Avatar className="w-24 h-24 mb-2">
            <AvatarFallback className="text-4xl">
              {agent.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <CardTitle className="text-2xl font-headline">{agent.name}</CardTitle>
          <CardDescription>Vous êtes connecté.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center space-y-6">
          <div className="w-full pt-4 space-y-2 text-left border-t">
            <div className="flex items-center text-muted-foreground">
                <HashIcon className="w-4 h-4 mr-3 shrink-0" />
                <span>Matricule: {agent.id}</span>
            </div>
            <div className="flex items-center text-muted-foreground">
                <MailIcon className="w-4 h-4 mr-3 shrink-0" />
                <span>Email: {agent.email}</span>
            </div>
          </div>
          
          <Button onClick={handleLogout} className="w-full" variant="secondary">
            <LogOutIcon className="mr-2 h-4 w-4" />
            Se Déconnecter
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
