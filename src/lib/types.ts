
import type { Timestamp } from 'firebase/firestore';

export interface Agent {
  id: string; // Utilise le document ID de Firestore, mais aussi le matricule.
  docId?: string; // Ajout pour stocker l'ID du document Firestore
  name: string;
  email: string;
  encoding: number[];
  photo: string; // Base64 encoded string of the agent's photo
}

export interface Attendance {
  id?: string; // Document ID de Firestore
  agentId: string;
  agentName: string;
  checkIn: Timestamp | Date | null;
  checkOut: Timestamp | Date | null;
  terminalId?: string; // ID of the terminal used for attendance
}

export interface Terminal {
    id: string; // Auto-generated Firestore document ID
    sitename: string;
    localisation: string;
    terminaltype: 'phone' | 'tablet' | 'other';
    os: 'android' | 'ios' | 'windows' | 'linux' | 'macos' | 'other';
    model: string;
    date_installation: Timestamp;
}
