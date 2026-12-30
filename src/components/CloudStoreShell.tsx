'use client';

import React from 'react';
import App, { type AppProps } from '../App';

export const CloudStoreShell: React.FC<AppProps> = ({ initialPathname, initialSnapshot }) => {
  return <App initialPathname={initialPathname} initialSnapshot={initialSnapshot} />;
};
