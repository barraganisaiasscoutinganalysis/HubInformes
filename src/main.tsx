import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'sonner';
import { Landing } from './landing/Landing';
import './fonts.css';
import './index.css';
import './visual-system.css';
import 'flag-icons/css/flag-icons.min.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Landing />
    <Toaster theme="dark" position="top-center" />
  </React.StrictMode>,
);
