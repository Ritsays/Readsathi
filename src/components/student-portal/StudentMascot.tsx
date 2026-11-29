import React from 'react';

interface StudentMascotProps {
  mood?: 'happy' | 'listening' | 'cheering';
  className?: string;
}

export const StudentMascot: React.FC<StudentMascotProps> = ({
  mood = 'happy',
  className = 'h-20 w-20',
}) => {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Crisp indigo-tinted circular backdrop */}
      <circle cx="60" cy="60" r="56" className="fill-[#EEF2FF] dark:fill-[#21253A]" />
      <circle
        cx="60"
        cy="60"
        r="54"
        className="stroke-[#C7D2FE] dark:stroke-indigo-700/50"
        strokeWidth="2"
      />

      {/* Open reading book held at bottom */}
      <path
        d="M26 84 C38 78, 52 80, 60 86 C68 80, 82 78, 94 84 L92 102 C80 96, 68 98, 60 103 C52 98, 40 96, 28 102 Z"
        className="fill-white dark:fill-[#26292E] stroke-[#0D9488] dark:stroke-teal-400"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <line
        x1="60"
        y1="86"
        x2="60"
        y2="103"
        className="stroke-[#0D9488] dark:stroke-teal-400"
        strokeWidth="2"
      />

      {/* Friendly Owl / Book Buddy body */}
      <ellipse
        cx="60"
        cy="60"
        rx="26"
        ry="27"
        className="fill-[#0D9488] dark:fill-[#1D6B63]"
      />
      {/* Crisp white belly */}
      <ellipse
        cx="60"
        cy="68"
        rx="16"
        ry="15"
        className="fill-white dark:fill-[#ECEBE6]"
      />

      {/* Ear tufts */}
      <path
        d="M36 42 L31 28 L46 36 Z"
        className="fill-[#0F766E] dark:fill-[#16554E]"
      />
      <path
        d="M84 42 L89 28 L74 36 Z"
        className="fill-[#0F766E] dark:fill-[#16554E]"
      />

      {/* Expressive eyes */}
      <circle cx="49" cy="52" r="9.5" className="fill-white" />
      <circle cx="71" cy="52" r="9.5" className="fill-white" />

      {mood === 'cheering' ? (
        <>
          <path
            d="M44 52 Q49 47 54 52"
            stroke="#1E293B"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M66 52 Q71 47 76 52"
            stroke="#1E293B"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <circle cx="50" cy="52" r="4.3" fill="#182026" />
          <circle cx="70" cy="52" r="4.3" fill="#182026" />
          <circle cx="51.5" cy="50.5" r="1.4" fill="#FFFFFF" />
          <circle cx="71.5" cy="50.5" r="1.4" fill="#FFFFFF" />
        </>
      )}

      {/* Rosy cheeks */}
      <circle cx="38" cy="59" r="3.5" fill="#F59E0B" opacity="0.45" />
      <circle cx="82" cy="59" r="3.5" fill="#F59E0B" opacity="0.45" />

      {/* Smiling beak */}
      <path d="M55 58 L65 58 L60 65 Z" fill="#F59E0B" />

      {/* Sound wave arcs when listening */}
      {mood === 'listening' && (
        <>
          <path
            d="M22 48 C18 54, 18 64, 22 70"
            className="stroke-amber-500"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M98 48 C102 54, 102 64, 98 70"
            className="stroke-amber-500"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Sparkle star when cheering */}
      {mood === 'cheering' && (
        <path
          d="M95 22 L97.5 27.5 L103 30 L97.5 32.5 L95 38 L92.5 32.5 L87 30 L92.5 27.5 Z"
          fill="#F59E0B"
        />
      )}
    </svg>
  );
};
