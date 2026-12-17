import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  schoolName: string;
  sppgName: string;
  servedSchoolCount?: number;
  theme?: 'light' | 'dark';
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  schoolName,
  sppgName,
  servedSchoolCount,
  theme = 'light',
}) => {
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 580);
    const removeTimer = window.setTimeout(() => setGone(true), 880);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (gone) return null;

  const isDark = theme === 'dark';

  return (
    <div
      role="status"
      aria-label="Memuat SiMBG"
      onClick={() => {
        setFading(true);
        window.setTimeout(() => setGone(true), 220);
      }}
      className={`fixed inset-0 z-[500] ${
        isDark ? 'bg-[#0B1924]' : 'bg-[#1B4965]'
      } text-[#FFFFFF] flex flex-col items-center justify-center px-6 cursor-pointer transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="max-w-sm w-full flex flex-col items-center text-center space-y-5 flat-slide-up">
        {isDark ? (
          <img
            src="/assets/aistudio/SiMBG_Dark_Mode_Logo__1__00511e4c.png"
            alt="SiMBG"
            width={240}
            height={82}
            className="h-16 sm:h-20 w-auto object-contain"
          />
        ) : (
          <div className="px-5 py-2.5 bg-white border-2 border-[#62B6CB] inline-flex items-center justify-center">
            <img
              src="/assets/aistudio/SiMBG_Rounded_Blue_Wordmark__1__048a3e25.png"
              alt="SiMBG"
              width={240}
              height={82}
              className="h-14 sm:h-16 w-auto object-contain"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-widest text-[#BEE9E8]">
            Portal MBG Kabupaten Banjarnegara
          </p>
          <p className="text-sm text-[#CAE9FF] font-medium">
            {servedSchoolCount && servedSchoolCount > 1
              ? `${sppgName} · ${servedSchoolCount} Sekolah Dilayani`
              : `${sppgName} · ${schoolName}`}
          </p>
        </div>

        <div className="w-44 h-1 bg-[#35607A] overflow-hidden">
          <div className="w-full h-full bg-[#62B6CB] origin-left flat-splash-bar" />
        </div>
      </div>
    </div>
  );
};
