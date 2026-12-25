import React from 'react';
import { Compass, ShieldCheck, MapPin, Mail, Sparkles } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="mt-auto bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800 text-sm">FoundIt Smart Lost &amp; Found</span>
          </div>

          <p className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} FoundIt MERN Application. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
