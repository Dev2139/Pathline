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
  const accent = selected ? '#FFCC00' : '#F5B800';

  const renderArtwork = () => {
    switch (iconKey) {
      case 'ahmedabad':
        // Sidi Saiyyed Jali — arched stone lattice with branching tree-of-life motif
        return (
          <>
            <path d="M18 78V48a30 30 0 0 1 60 0v30" stroke={stroke} />
            <path d="M24 78V50a24 24 0 0 1 48 0v28" stroke={stroke} />
            <path d="M48 78V46" stroke={accent} strokeWidth="2.4" />
            <path d="M48 62c-8-2-14-8-16-16M48 56c8-2 14-8 16-16M48 50c-5-6-7-12-6-18M48 50c5-6 7-12 6-18" stroke={accent} />
            <circle cx="36" cy="44" r="2.2" fill={accent} stroke="none" />
            <circle cx="60" cy="44" r="2.2" fill={accent} stroke="none" />
            <circle cx="48" cy="34" r="2.5" fill={accent} stroke="none" />
            <path d="M12 78h72" stroke={stroke} />
          </>
        );
      case 'mumbai':
        // Gateway of India — grand central arch, flanking turrets, sea wave
        return (
          <>
            <path d="M14 74h68" stroke={stroke} />
            <path d="M20 74V44h12v30M64 74V44h12v30" stroke={stroke} />
            <path d="M32 74V36h32v38" stroke={stroke} />
            <path d="M39 74V54a9 9 0 0 1 18 0v20" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M20 44l6-10 6 10M64 44l6-10 6 10M42 36l6-9 6 9" stroke={accent} />
            <path d="M18 81c6-2 12 2 18 0s12 2 18 0 12 2 18 0 8-1 10 0" stroke={accent} />
          </>
        );
      case 'delhi':
        // India Gate — tall memorial arch with stepped crown & flame
        return (
          <>
            <path d="M18 78h60" stroke={stroke} />
            <path d="M26 78V32h44v46" stroke={stroke} />
            <path d="M38 78V50a10 10 0 0 1 20 0v28" stroke={stroke} />
            <path d="M24 32h48M28 25h40v7H28zM35 20h26v5H35z" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M48 68c-2.5 0-4-2-4-4.2 0-2.5 2-4.8 4-6.8 2 2 4 4.3 4 6.8 0 2.2-1.5 4.2-4 4.2z" fill={accent} stroke={stroke} />
          </>
        );
      case 'bengaluru':
        // Vidhana Soudha — grand neo-Dravidian dome + wide colonnaded portico
        return (
          <>
            <path d="M10 76h76M14 76V48h68v28" stroke={stroke} />
            <path d="M34 48v-8a14 14 0 0 1 28 0v8" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 20v6M44 24h8" stroke={accent} />
            <path d="M22 48v28M30 48v28M40 52v24M48 52v24M56 52v24M66 48v28M74 48v28" stroke={stroke} />
            <path d="M36 48l12-8 12 8" stroke={accent} />
          </>
        );
      case 'hyderabad':
        // Charminar — 4 tall minarets + central pointed arch
        return (
          <>
            <path d="M14 78h68" stroke={stroke} />
            <path d="M22 78V26l4-6 4 6v52M66 78V26l4-6 4 6v52" stroke={stroke} />
            <path d="M30 46h36M30 58h36" stroke={stroke} />
            <path d="M40 78V58a8 8 0 0 1 16 0v20" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M34 46V30l3-5 3 5v16M56 46V30l3-5 3 5v16" stroke={accent} />
          </>
        );
      case 'chennai':
        // Chennai Central Railway Station — central clock tower + twin side domes
        return (
          <>
            <path d="M12 76h72M16 76V46h64v30" stroke={stroke} />
            <path d="M40 46V24h16v22" stroke={stroke} />
            <path d="M48 16l6 8H42l6-8z" fill={accent} stroke={stroke} />
            <circle cx="48" cy="34" r="4.5" fill={accent} fillOpacity="0.3" stroke={stroke} />
            <path d="M20 46a6 6 0 0 1 12 0M64 46a6 6 0 0 1 12 0" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M43 76V60a5 5 0 0 1 10 0v16" stroke={stroke} />
          </>
        );
      case 'kolkata':
        // Victoria Memorial — grand central dome + colonnade wings
        return (
          <>
            <path d="M10 76h76M16 76V54h64v22" stroke={stroke} />
            <path d="M32 54V40a16 16 0 0 1 32 0v14" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M48 16v8M45 20h6" stroke={accent} />
            <path d="M20 54V44a4 4 0 0 1 8 0v10M68 54V44a4 4 0 0 1 8 0v10" stroke={stroke} />
            <path d="M42 76V62a6 6 0 0 1 12 0v14" stroke={stroke} />
          </>
        );
      case 'pune':
        // Shaniwar Wada — fortified gateway arch & crenellated bastions
        return (
          <>
            <path d="M12 76h72" stroke={stroke} />
            <path d="M16 76V36h6v4h6v-4h6v4h28v-4h6v4h6v-4h6v40" stroke={stroke} />
            <path d="M36 76V52a12 12 0 0 1 24 0v24" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 40v36M22 52h6M68 52h6" stroke={stroke} />
            <circle cx="43" cy="58" r="1.5" fill={accent} stroke="none" />
            <circle cx="53" cy="58" r="1.5" fill={accent} stroke="none" />
          </>
        );
      case 'surat':
        // Surat Castle — twin circular bastions + crenellated fort wall
        return (
          <>
            <path d="M12 76h72" stroke={stroke} />
            <path d="M18 76V34a8 8 0 0 1 16 0v42M62 76V34a8 8 0 0 1 16 0v42" fill={accent} fillOpacity="0.18" stroke={stroke} />
            <path d="M34 44h28v32H34z" stroke={stroke} />
            <path d="M42 76V58a6 6 0 0 1 12 0v18" stroke={stroke} />
            <path d="M38 44v-5h6v5h8v-5h6v5" stroke={accent} />
          </>
        );
      case 'vadodara':
        // Lakshmi Vilas Palace — Indo-Saracenic dome + clock tower
        return (
          <>
            <path d="M12 76h72M16 76V50h64v26" stroke={stroke} />
            <path d="M24 50V26l5-8 5 8v24" stroke={stroke} />
            <circle cx="29" cy="34" r="3" fill={accent} stroke={stroke} />
            <path d="M44 50V38a10 10 0 0 1 20 0v12" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M54 22v6M40 76V62a5 5 0 0 1 10 0v14M56 76V62a5 5 0 0 1 10 0v14" stroke={stroke} />
          </>
        );
      case 'jaipur':
        // Hawa Mahal — tiered honeycomb jharokha facade
        return (
          <>
            <path d="M14 76h68" stroke={stroke} />
            <path d="M20 76V56h56v20M26 56V42h44v14M34 42V30h28v12" stroke={stroke} />
            <path d="M42 30a6 6 0 0 1 12 0" fill={accent} fillOpacity="0.25" stroke={stroke} />
            <path d="M28 64a3 3 0 0 1 6 0M39 64a3 3 0 0 1 6 0M51 64a3 3 0 0 1 6 0M62 64a3 3 0 0 1 6 0" stroke={accent} />
            <path d="M34 50a3 3 0 0 1 6 0M45 50a3 3 0 0 1 6 0M56 50a3 3 0 0 1 6 0" stroke={accent} />
          </>
        );
      case 'lucknow':
        // Rumi Darwaza — ornate Awadhi arch + twin chhatris
        return (
          <>
            <path d="M14 76h68" stroke={stroke} />
            <path d="M22 76V38l10-10h32l10 10v38" stroke={stroke} />
            <path d="M36 76V50c0-8 12-14 12-14s12 6 12 14v26" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M26 28v-7a4 4 0 0 1 8 0v7M62 28v-7a4 4 0 0 1 8 0v7M48 18v10" stroke={accent} />
          </>
        );
      case 'chandigarh':
        // Open Hand Monument
        return (
          <>
            <path d="M24 78h48M42 78l4-24h4l4 24" stroke={stroke} />
            <path d="M32 48c-6 0-10-4-10-9 0-4 3-7 7-7h10l6-14c1.5-3 5-2 5 1v13h6V20c0-3 4-3 4 0v12h5V23c0-3 4-3 4 0v14c0 9-7 15-16 15H32z" fill={accent} fillOpacity="0.25" stroke={stroke} />
          </>
        );
      case 'rajkot':
        // Jubilee Garden Clock Tower
        return (
          <>
            <path d="M22 78h52M36 78V34h24v44" stroke={stroke} />
            <path d="M34 34l14-16 14 16H34z" fill={accent} fillOpacity="0.25" stroke={stroke} />
            <circle cx="48" cy="46" r="6.5" fill="#FFFFFF" stroke={stroke} />
            <path d="M48 42v4l3 2" stroke={accent} />
            <path d="M43 78V64a5 5 0 0 1 10 0v14" stroke={stroke} />
          </>
        );
      case 'indore':
        // Rajwada Palace
        return (
          <>
            <path d="M14 76h68M20 76V46h56v30M26 46V32h44v14M36 32V22h24v10" stroke={stroke} />
            <path d="M42 76V58a6 6 0 0 1 12 0v18" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M28 56h8M60 56h8M32 39h6M58 39h6" stroke={accent} />
          </>
        );
      case 'agra':
        // Taj Mahal
        return (
          <>
            <path d="M10 76h76M28 76V48h40v28" stroke={stroke} />
            <path d="M36 48c0-11 6-18 12-22 6 4 12 11 12 22" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 18v8M18 76V38M78 76V38M24 76V44M72 76V44" stroke={stroke} />
            <path d="M42 76V60a6 6 0 0 1 12 0v16" stroke={stroke} />
          </>
        );
      case 'kochi':
        // Chinese Fishing Nets
        return (
          <>
            <path d="M12 74c10-3 20 3 30 0s20 3 30 0 8-1 12 0" stroke={accent} />
            <path d="M22 72L48 24l26 30" stroke={stroke} />
            <path d="M48 24L32 54M48 24l18 32" stroke={stroke} />
            <path d="M32 54q16 14 34 0l-17 12-17-12z" fill={accent} fillOpacity="0.22" stroke={stroke} />
          </>
        );
      case 'bhopal':
        // Taj-ul-Masajid
        return (
          <>
            <path d="M12 76h72M26 76V48h44v28" stroke={stroke} />
            <path d="M18 76V26l3-6 3 6v50M72 76V26l3-6 3 6v50" stroke={stroke} />
            <path d="M38 48a10 10 0 0 1 20 0" fill={accent} fillOpacity="0.24" stroke={stroke} />
            <path d="M42 76V60a6 6 0 0 1 12 0v16" stroke={stroke} />
          </>
        );
      case 'patna':
        // Golghar — beehive dome + external spiral steps
        return (
          <>
            <path d="M14 76h68" stroke={stroke} />
            <path d="M22 76c0-32 12-52 26-52s26 20 26 52" fill={accent} fillOpacity="0.2" stroke={stroke} />
            <path d="M24 64h48M28 52h40M34 40h28" stroke={accent} />
            <path d="M44 76V66a4 4 0 0 1 8 0v10" stroke={stroke} />
          </>
        );
      case 'varanasi':
        // Varanasi Ghats & Temple Spire
        return (
          <>
            <path d="M12 74c8-2 16 2 24 0s16 2 24 0 16 2 24 0" stroke={accent} />
            <path d="M16 66h64M20 58h56M26 50h44" stroke={stroke} />
            <path d="M38 50V34l10-16 10 16v16" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 14v4" stroke={accent} />
          </>
        );
      case 'nagpur':
        // Deekshabhoomi Stupa
        return (
          <>
            <path d="M12 76h72M20 76V62h56v14" stroke={stroke} />
            <path d="M24 62a24 24 0 0 1 48 0" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 26v12M42 32h12" stroke={accent} />
            <path d="M42 76V64a6 6 0 0 1 12 0v12" stroke={stroke} />
          </>
        );
      case 'nashik':
        // Kalaram Temple Shikhara
        return (
          <>
            <path d="M16 76h64M26 76V52h44v24" stroke={stroke} />
            <path d="M36 52l6-24h12l6 24" fill={accent} fillOpacity="0.22" stroke={stroke} />
            <path d="M48 16v12M43 76V60a5 5 0 0 1 10 0v16" stroke={stroke} />
          </>
        );
      case 'mysuru':
        // Mysore Palace
        return (
          <>
            <path d="M10 76h76M16 76V48h64v28" stroke={stroke} />
            <path d="M40 48V34a8 8 0 0 1 16 0v14" fill={accent} fillOpacity="0.24" stroke={stroke} />
            <path d="M22 48v-8a4 4 0 0 1 8 0v8M66 48v-8a4 4 0 0 1 8 0v8" stroke={stroke} />
            <path d="M48 20v6M34 76V60a4 4 0 0 1 8 0v16M54 76V60a4 4 0 0 1 8 0v16" stroke={stroke} />
          </>
        );
      case 'amritsar':
        // Golden Temple (Harmandir Sahib)
        return (
          <>
            <path d="M12 74c8-2 16 2 24 0s16 2 24 0 16 2 24 0" stroke={accent} />
            <path d="M26 66V44h44v22" fill={accent} fillOpacity="0.18" stroke={stroke} />
            <path d="M38 44c0-9 5-14 10-17 5 3 10 8 10 17" fill={accent} fillOpacity="0.35" stroke={stroke} />
            <path d="M48 21v6M42 66V54a6 6 0 0 1 12 0v12" stroke={stroke} />
          </>
        );
      default:
        return (
          <>
            <path d="M18 76h60M28 76V40l20-16 20 16v36" stroke={stroke} />
            <path d="M42 76V56a6 6 0 0 1 12 0v20" fill={accent} fillOpacity="0.25" stroke={stroke} />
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
