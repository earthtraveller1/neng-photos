import { ICONS } from './icons';

interface IconProps {
    name: string;
    size?: number;
    strokeWidth?: number;
}

export function Icon({ name, size, strokeWidth }: IconProps) {
    return (
        <svg
            className="icon"
            width={size || 18}
            height={size || 18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth || 1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {ICONS[name] || ICONS.rect}
        </svg>
    );
}
