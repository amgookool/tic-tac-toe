import { initializeApp } from 'firebase/app';
import { initializeAnalytics } from 'firebase/analytics';

const firebaseConfig = {
	apiKey: 'AIzaSyB3H1sFXZuEoCqjdh3bEMXiYkJAxFmAI74',
	authDomain: 'amgookool-portfolio.firebaseapp.com',
	projectId: 'amgookool-portfolio',
	storageBucket: 'amgookool-portfolio.firebasestorage.app',
	messagingSenderId: '406641606493',
	appId: '1:406641606493:web:0937e07fa8be31625072b4',
	measurementId: 'G-P8C4BJTK89'
};

const app = initializeApp(firebaseConfig);
const analytics = initializeAnalytics(app);

export * from './game/types.js';
export * from './game/core.js';
export * from './game/store.js';
export { app, analytics };
