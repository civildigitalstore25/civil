import React from 'react';
import AnnouncementBar from '../layout/AnnouncementBar';
import Header from '../layout/Header';
import Navbar from '../layout/Navbar';
import Footer from '../layout/Footer';
import WhatsAppButton from '../common/WhatsAppButton';

export const BlogLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-white text-slate-900 flex flex-col justify-between font-sans">
    <header className="sticky top-0 z-50 w-full shadow-sm">
      <AnnouncementBar />
      <Header />
      <Navbar />
    </header>
    <main className="w-full flex-1">{children}</main>
    <Footer />
    <WhatsAppButton />
  </div>
);

export default BlogLayout;
