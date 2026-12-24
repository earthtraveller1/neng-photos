import { memo, useEffect, useRef } from 'react';
import type { Layer } from '../types';

interface LayerThumbProps {
    layer: Layer;
    docWidth: number;
    docHeight: number;
    tick: number;
}

export const LayerThumb = memo(function LayerThumb({ layer, docWidth, docHeight }: LayerThumbProps) {
    const ref = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const cv = ref.current;
        if (!cv) {
            return;
        }
        const ctx = cv.getContext('2d');
        if (!ctx) {
            return;
        }
        ctx.clearRect(0, 0, cv.width, cv.height);
        const scale = Math.min(cv.width / docWidth, cv.height / docHeight);
        const w = docWidth * scale;
        const h = docHeight * scale;
        const x = (cv.width - w) / 2;
        const y = (cv.height - h) / 2;
        ctx.drawImage(layer.canvas, x, y, w, h);
    });
    return <canvas className="layer-thumb" ref={ref} width={52} height={40} />;
});
