import React from 'react';

export interface CityLandmarkIconProps {
  iconKey: string;
  selected?: boolean;
  className?: string;
}

export const CityLandmarkIcon: React.FC<CityLandmarkIconProps> = ({
  iconKey,
  selected = false,
  className = 'h-16 w-16',
}) => {
  const stroke = selected ? '#A16207' : 'currentColor';
  const accent = selected ? '#FDEC00' : '#F5B800';

  const renderArtwork = () => {
    switch (iconKey) {
      case 'dehradun':
        // Ghanta Ghar (Clock Tower) & Shivalik hills
        return (
          <>
            <path d="M10 76l16-14 10 8M60 70l12-12 14 18" stroke={accent} />
            <path d="M18 76h60" stroke={stroke} />
            <path d="M38 76V36h20v40" stroke={stroke} />
            <path d="M36 36h24l-5-8H41l-5 8z" fill={accent} fillOpacity="0.24" stroke={stroke} />
            <path d="M48 16l6 12H42l6-12z" fill={accent} fillOpacity="0.3" stroke={stroke} />
            <circle cx="48" cy="48" r="6" fill="#FFFFFF" stroke={stroke} />
            <path d="M48 44v4l3 2" stroke={accent} />
            <path d="M43 76V62a5 5 0 0 1 10 0v14" stroke={stroke} />
          </>
        );
      case 'haridwar':
        // Har Ki Pauri Ghat Arch, Sacred Ganga Waves & Floating Diya Flame
        return (
          <>
            <path d="M12 76c8-2 16 2 24 0s16 2 24 0 16 2 24 0" stroke={accent} />
            <path d="M16 68h64" stroke={stroke} />
            <path d="M22 68V42l6-10 6 10v26M62 68V42l6-10 6 10v26" stroke={stroke} />
            <path d="M34 46h28" stroke={stroke} />
            <path d="M40 68V54a8 8 0 0 1 16 0v14" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M48 34c-2.8 0-4.5-2.2-4.5-4.6 0-2.6 2.2-5 4.5-7.4 2.3 2.4 4.5 4.8 4.5 7.4 0 2.4-1.7 4.6-4.5 4.6z" fill={accent} stroke={stroke} />
            <path d="M40 36h16l-3 5H43l-3-5z" fill={accent} fillOpacity="0.25" stroke={stroke} />
          </>
        );
      case 'haldwani':
        // Gateway to Kumaon Foothills & Heritage Arch
        return (
          <>
            <path d="M10 64l18-20 12 12 16-18 14 14 16 12" stroke={accent} />
            <path d="M12 76h72" stroke={stroke} />
            <path d="M24 76V48h48v28" fill="#FFFFFF" fillOpacity="0.7" stroke={stroke} />
            <path d="M38 76V58a10 10 0 0 1 20 0v18" fill={accent} fillOpacity="0.24" stroke={stroke} />
            <path d="M24 48l24-12 24 12" stroke={stroke} />
            <circle cx="48" cy="43" r="3" fill={accent} stroke="none" />
          </>
        );
      case 'rishikesh':
        // Iconic Lakshman Jhula Suspension Bridge over Ganga
        return (
          <>
            <path d="M10 74c9-2.5 18 2.5 27 0s18 2.5 27 0 14 2 22 0" stroke={accent} />
            <path d="M22 66V30l5-8 5 8v36M64 66V30l5-8 5 8v36" fill={accent} fillOpacity="0.16" stroke={stroke} />
            <path d="M10 56h76" stroke={stroke} />
            <path d="M10 40c8 10 12 14 17 16M27 26c12 18 30 18 42 0M69 56c5-2 9-6 17-16" stroke={stroke} />
            <path d="M36 41v15M48 43v13M60 41v15" stroke={accent} />
          </>
        );
      case 'nainital':
        // Naini Lake Sailboat & Surrounding Naina Hills
        return (
          <>
            <path d="M10 54l18-20 14 12 18-18 26 26" stroke={stroke} />
            <path d="M12 64h72" stroke={stroke} />
            <path d="M48 34v22M48 36l14 18H48zM48 40L36 54h12z" fill={accent} fillOpacity="0.28" stroke={stroke} />
            <path d="M32 58h32l-5 6H37l-5-6z" fill={accent} fillOpacity="0.25" stroke={stroke} />
            <path d="M14 72c8-2 16 2 24 0s16 2 24 0 16 2 20 0" stroke={accent} />
          </>
        );
      case 'roorkee':
        // Thomason Heritage Dome & Solani Canal Arches
        return (
          <>
            <path d="M10 76h76" stroke={stroke} />
            <path d="M14 76V52h68v24" stroke={stroke} />
            <path d="M36 52V40a12 12 0 0 1 24 0v12" fill={accent} fillOpacity="0.24" stroke={stroke} />
            <path d="M48 20v8M44 24h8" stroke={accent} />
            <path d="M22 76V62a6 6 0 0 1 12 0v14M42 76V62a6 6 0 0 1 12 0v14M62 76V62a6 6 0 0 1 12 0v14" fill={accent} fillOpacity="0.16" stroke={stroke} />
            <path d="M14 82c10-2 20 2 34 0s24 2 34 0" stroke={accent} />
          </>
        );
      case 'rudrapur':
        // Tarai Town Clock/Gateway Arch & Skyline
        return (
          <>
            <path d="M12 76h72" stroke={stroke} />
            <path d="M18 76V46h16v30M62 76V46h16v30" stroke={stroke} />
            <path d="M34 76V34h28v42" stroke={stroke} />
            <path d="M34 34l14-14 14 14H34z" fill={accent} fillOpacity="0.26" stroke={stroke} />
            <path d="M41 76V56a7 7 0 0 1 14 0v20" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M23 56h6M23 64h6M67 56h6M67 64h6" stroke={accent} />
          </>
        );
      case 'almora':
      case 'pithoragarh':
      case 'srinagar':
      case 'kotdwar':
      case 'new-tehri':
      case 'uttarkashi':
      case 'champawat':
      case 'bageshwar':
      case 'rudraprayag':
      case 'uttarakhand-hills':
        // Himalayan Peaks & Heritage Temple Roofline
        return (
          <>
            <path d="M10 66l20-26 14 14 18-24 24 36" stroke={stroke} />
            <path d="M25 46l5-6 5 6M57 38l5-8 6 8" stroke={accent} />
            <path d="M12 76h72" stroke={stroke} />
            <path d="M36 76V54l12-10 12 10v22" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M44 76V64a4 4 0 0 1 8 0v12" stroke={stroke} />
          </>
        );
      case 'surat':
        // Surat Diamond Pavilion & Tapi Suspension Bridge
        return (
          <>
            <path d="M12 72c8-2 16 2 24 0s16 2 24 0 14 2 24 0" stroke={accent} />
            <path d="M14 62h68" stroke={stroke} />
            <path d="M32 42l16-16 16 16-16 18-16-18z" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M32 42h32M48 26l-6 16 6 18 6-18-6-16z" stroke={stroke} />
            <path d="M16 62c8-8 12-10 16-12M80 62c-8-8-12-10-16-12" stroke={accent} />
          </>
        );
      case 'ahmedabad':
        return (
          <>
            <path d="M18 78V48a30 30 0 0 1 60 0v30" stroke={stroke} />
            <path d="M24 78V50a24 24 0 0 1 48 0v28" stroke={stroke} />
            <path d="M48 78V46" stroke={accent} strokeWidth="2.4" />
            <path d="M12 78h72" stroke={stroke} />
          </>
        );
      case 'mumbai':
        return (
          <>
            <path d="M14 74h68" stroke={stroke} />
            <path d="M20 74V44h12v30M64 74V44h12v30M32 74V36h32v38" stroke={stroke} />
            <path d="M39 74V54a9 9 0 0 1 18 0v20" fill={accent} fillOpacity="0.22" stroke={stroke} />
          </>
        );
      case 'delhi':
        return (
          <>
            <path d="M18 78h60" stroke={stroke} />
            <path d="M26 78V32h44v46M38 78V50a10 10 0 0 1 20 0v28" stroke={stroke} />
          </>
        );
      default:
        return (
          <>
            <path d="M10 66l20-26 14 14 18-24 24 36" stroke={stroke} />
            <path d="M12 76h72" stroke={stroke} />
            <path d="M36 76V54l12-10 12 10v22" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M44 76V64a4 4 0 0 1 8 0v12" stroke={stroke} />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {renderArtwork()}
    </svg>
  );
};
