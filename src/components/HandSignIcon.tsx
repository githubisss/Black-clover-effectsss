import { ElementType } from '../types/elements';

interface HandSignIconProps {
  element: Exclude<ElementType, ElementType.NONE>;
  color?: string;
  size?: number;
}

export function HandSignIcon({
  element,
  color = 'currentColor',
  size = 36,
}: HandSignIconProps) {
  // Clean geometric vector hand silhouettes for each CV gesture
  switch (element) {
    case ElementType.FIRE:
      // Open Palm (all 5 fingers extended)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 22V10.5C12 9.67 12.67 9 13.5 9C14.33 9 15 9.67 15 10.5V19M15 19V7.5C15 6.67 15.67 6 16.5 6C17.33 6 18 6.67 18 7.5V19M18 19V6.5C18 5.67 18.67 5 19.5 5C20.33 5 21 5.67 21 6.5V19M21 19V8.5C21 7.67 21.67 7 22.5 7C23.33 7 24 7.67 24 8.5V21M24 21L26.8 16.2C27.25 15.45 28.22 15.2 28.97 15.65C29.72 16.1 29.96 17.07 29.51 17.82L25.6 25.4C24.2 28.1 21.5 31 18.2 31C14.1 31 12 28.1 12 24.4V22Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case ElementType.WATER:
      // Peace Sign (Index + Middle extended, Ring + Pinky curled)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M14.5 21L12.6 8.5C12.45 7.68 13.02 6.9 13.84 6.76C14.66 6.62 15.44 7.18 15.58 8L17.8 19M17.8 19L19.4 7.4C19.52 6.58 20.28 6.02 21.1 6.14C21.92 6.26 22.48 7.02 22.36 7.84L20.8 19.5M20.8 19.5C20.8 18.4 21.7 17.5 22.8 17.5C23.9 17.5 24.8 18.4 24.8 19.5V22M24.8 20.2C24.8 19.26 25.56 18.5 26.5 18.5C27.44 18.5 28.2 19.26 28.2 20.2V25.5C28.2 29.1 25.1 32 21.2 32H18.4C14.9 32 12.6 29.3 12.6 25.8V22.5C12.6 21.3 13.5 20.3 14.7 20.3H17.2"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case ElementType.LIGHTNING:
      // Rock Horns (Index + Pinky extended, Middle + Ring curled)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M13 21V9.5C13 8.67 13.67 8 14.5 8C15.33 8 16 8.67 16 9.5V19M16 19C16 17.9 16.9 17 18 17C19.1 17 20 17.9 20 19V21.5M20 19C20 17.9 20.9 17 22 17C23.1 17 24 17.9 24 19V21.5M24 20V10.5C24 9.67 24.67 9 25.5 9C26.33 9 27 9.67 27 10.5V25C27 28.8 24.1 31.5 20.3 31.5H18.2C14.6 31.5 12.2 28.9 12.2 25.2V22.4C12.2 21.2 13.1 20.2 14.3 20.2H18.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case ElementType.WIND:
      // Three Fingers Up (Index + Middle + Ring extended)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M13 21V9.5C13 8.67 13.67 8 14.5 8C15.33 8 16 8.67 16 9.5V19M16 19V7.5C16 6.67 16.67 6 17.5 6C18.33 6 19 6.67 19 7.5V19M19 19V9C19 8.17 19.67 7.5 20.5 7.5C21.33 7.5 22 8.17 22 9V20.5M22 20C22 18.9 22.9 18 24 18C25.1 18 26 18.9 26 20V25.5C26 29 23.2 31.5 19.6 31.5H17.8C14.4 31.5 12 29 12 25.4V22.5C12 21.3 12.9 20.3 14.1 20.3H17.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case ElementType.EARTH:
      // Closed Fist
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12.5 19.5C12.5 17.6 14 16 15.9 16C16.8 16 17.6 16.4 18.2 17C18.8 16.4 19.6 16 20.5 16C21.4 16 22.2 16.4 22.8 17C23.4 16.4 24.2 16 25.1 16C26.9 16 28.4 17.5 28.4 19.3V24.5C28.4 28.6 25.1 31.5 20.8 31.5H18.8C14.9 31.5 12.2 28.6 12.2 24.7V20.5C12.2 19.9 12.3 19.5 12.5 19.5ZM14 22.5H23.5"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case ElementType.CLONE:
      // Crossed vertical + horizontal index fingers seal (Shadow Clone)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          {/* Vertical hand pointing up */}
          <path
            d="M18.5 25V8.5C18.5 7.4 19.4 6.5 20.5 6.5C21.6 6.5 22.5 7.4 22.5 8.5V25"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="15.5"
            y="24.5"
            width="10"
            height="9"
            rx="3.5"
            stroke={color}
            strokeWidth="1.9"
          />
          {/* Horizontal hand crossing in front */}
          <path
            d="M9 14.5H29.5C30.6 14.5 31.5 15.4 31.5 16.5C31.5 17.6 30.6 18.5 29.5 18.5H9"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="6.5"
            y="12.5"
            width="6.5"
            height="8.5"
            rx="2.5"
            stroke={color}
            strokeWidth="1.9"
          />
        </svg>
      );

    case ElementType.CHARACTER:
      // Shaka Sign (Thumb + Pinky extended, Index + Middle + Ring curled)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12.5 21.5L7.6 17.8C6.9 17.25 6.75 16.25 7.3 15.55C7.85 14.85 8.85 14.7 9.55 15.25L14 18.7C14 17.5 14.9 16.6 16 16.6C17.1 16.6 18 17.5 18 18.6V20.5M18 18.6C18 17.5 18.9 16.6 20 16.6C21.1 16.6 22 17.5 22 18.6V20.5M22 18.6C22 17.5 22.9 16.6 24 16.6C25.1 16.6 26 17.5 26 18.6V20.5M26 19.5L28.8 10.5C29.05 9.7 29.9 9.25 30.7 9.5C31.5 9.75 31.95 10.6 31.7 11.4L28.5 24.2C27.5 28.4 24.4 31.5 20.2 31.5H17.6C14.1 31.5 11.8 28.9 11.8 25.3V22.8C11.8 22.2 12.1 21.7 12.5 21.5Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
