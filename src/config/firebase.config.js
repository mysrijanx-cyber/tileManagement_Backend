
// // export default firebaseApp; 
// import admin from 'firebase-admin';
// import { readFileSync } from 'fs';
// import { fileURLToPath } from 'url';
// import { dirname, join } from 'path';

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = dirname(__filename);

// let firebaseApp;

// try {
//   const serviceAccount = JSON.parse(
//     readFileSync(join(__dirname, '../../firebase-service-account.json'), 'utf8')
//   );
  
//   firebaseApp = admin.initializeApp({
//     credential: admin.credential.cert(serviceAccount),
//   });
  
//   console.log('✅ Firebase Admin initialized successfully');
// } catch (error) {
//   console.error('❌ Firebase Admin initialization failed:', error.message);
//   throw error;
// }

// export const db = admin.firestore();
// export const auth = admin.auth();
// export const FieldValue = admin.firestore.FieldValue;
// export const Timestamp = admin.firestore.Timestamp;

// export default firebaseApp; 
import admin from 'firebase-admin';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let firebaseApp;

// ═══════════════════════════════════════════════════════════════
// 🔥 FIREBASE ADMIN - HYBRID APPROACH
// ═══════════════════════════════════════════════════════════════

try {
  if (admin.apps.length === 0) {
    
    // PRODUCTION: Use environment variables
    if (process.env.NODE_ENV === 'production') {
      console.log('🔥 [PRODUCTION] Initializing from environment variables...');
      
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
      
      if (!process.env.FIREBASE_PROJECT_ID || 
          !process.env.FIREBASE_CLIENT_EMAIL || 
          !privateKey) {
        throw new Error('Missing Firebase environment variables in production');
      }

      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKey,
        }),
      });

      console.log('✅ Firebase initialized (Environment Variables)');
    } 
    // DEVELOPMENT: Try JSON file first
    else {
      const jsonPath = join(__dirname, '../../firebase-service-account.json');
      
      if (existsSync(jsonPath)) {
        console.log('🔥 [DEVELOPMENT] Initializing from JSON file...');
        
        const serviceAccount = JSON.parse(readFileSync(jsonPath, 'utf8'));
        
        firebaseApp = admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });

        console.log('✅ Firebase initialized (JSON File)');
      } 
      // Fallback to environment variables
      else {
        console.log('⚠️  JSON file not found, using environment variables...');
        
        const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
        
        if (!process.env.FIREBASE_PROJECT_ID || 
            !process.env.FIREBASE_CLIENT_EMAIL || 
            !privateKey) {
          throw new Error('Missing Firebase credentials (both file and env vars)');
        }

        firebaseApp = admin.initializeApp({
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: privateKey,
          }),
        });

        console.log('✅ Firebase initialized (Environment Variables)');
      }
    }

    console.log(`   Project: ${admin.app().options.projectId}`);
  } else {
    firebaseApp = admin.app();
  }
} catch (error) {
  console.error('❌ Firebase initialization failed:', error.message);
  console.error('   Stack:', error.stack);
  process.exit(1);
}

// Exports
export const db = admin.firestore();
export const auth = admin.auth();
export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;
export default firebaseApp;