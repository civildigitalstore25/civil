import React from 'react';
import WhatsAppButton from '../common/WhatsAppButton';
import AnnouncementBar from '../layout/AnnouncementBar';
import Header from '../layout/Header';
import Navbar from '../layout/Navbar';
import Footer from '../layout/Footer';

interface AuthLayoutProps {
  type: 'login' | 'register' | 'password';
  /**
   * Optional first column (heading, Google, guest option). On desktop the card splits into
   * two columns so everything fits on one screen; on mobile the columns stack.
   */
  aside?: React.ReactNode;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ type, aside, children }) => {
  const wide = Boolean(aside);
  const maxWidth = !wide ? 'sm:max-w-[420px]' : type === 'register' ? 'lg:max-w-[980px] sm:max-w-[480px]' : 'lg:max-w-[880px] sm:max-w-[440px]';

  return (
    <div className="min-h-screen w-full flex flex-col bg-white sm:bg-slate-50 text-slate-800 font-sans antialiased">
      <header className="sticky top-0 z-50 w-full shadow-md">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>

      {/* Extra bottom space on mobile so the floating WhatsApp button never covers a button. */}
      <main className="flex-1 flex w-full justify-center px-0 pt-5 pb-24 sm:px-6 sm:py-8 lg:py-10">
        <div
          className={`relative w-full ${maxWidth} self-start bg-white sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_10px_40px_rgba(15,23,42,0.07)] ${
            wide ? 'lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : ''
          }`}
        >
          {wide && (
            <section className="relative px-5 pt-1 sm:px-8 sm:pt-8 lg:p-10 lg:rounded-l-3xl lg:bg-gradient-to-b lg:from-amber-50/80 lg:via-white lg:to-white lg:border-r lg:border-slate-100">
              {aside}
            </section>
          )}

          <section className={`relative ${wide ? 'px-5 pb-6 pt-0 sm:px-8 sm:pb-8 lg:p-10 lg:flex lg:flex-col lg:justify-center' : 'p-5 sm:p-8'}`}>
            {/* "or" badge on the line between the two columns (desktop only) */}
            {wide && (
              <span className="hidden lg:flex absolute -left-[18px] top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[10px] font-extrabold uppercase text-slate-400">
                or
              </span>
            )}
            {children}
          </section>
        </div>
      </main>

      <Footer />
      <WhatsAppButton />
    </div>
  );
};

export default AuthLayout;
