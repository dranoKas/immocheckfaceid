
import { initializeApp, getApp, getApps } from 'firebase/app';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCPzjFyqtOUfjuv0RGotHDiiqfLIfNMxfY",
  authDomain: "materialx-9be3b.firebaseapp.com",
  databaseURL: "https://materialx-9be3b.firebaseio.com",
  projectId: "materialx-9be3b",
  storageBucket: "materialx-9be3b.appspot.com",
  messagingSenderId: "977422050142",
  appId: "1:977422050142:web:faaa96ca2e34460561a5cf",
  measurementId: "G-S80B2CYFDP"
};

// Initialiser Firebase
const firebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const firestore = getFirestore(firebaseApp);

// Activer la persistance hors ligne
if (typeof window !== 'undefined') {
    try {
        enableIndexedDbPersistence(firestore)
            .catch((err) => {
                if (err.code == 'failed-precondition') {
                    // Probablement plusieurs onglets ouverts, ce qui n'est pas autorisé.
                    // La persistance sera désactivée.
                    console.warn('La persistance Firestore a échoué : plusieurs onglets ouverts.');
                } else if (err.code == 'unimplemented') {
                    // Le navigateur ne supporte pas la persistance.
                    console.warn('Ce navigateur ne supporte pas la persistance hors ligne de Firestore.');
                }
            });
    } catch (error) {
        console.error("Erreur lors de l'activation de la persistance Firestore:", error);
    }
}


export { firebaseApp, firestore };
