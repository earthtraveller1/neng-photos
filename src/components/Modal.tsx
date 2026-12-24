import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface ModalProps {
    title: string;
    onClose?: () => void;
    wide?: boolean;
    className?: string;
    footer?: ReactNode;
    children: ReactNode;
}

export function Modal({ title, onClose, wide, className, footer, children }: ModalProps) {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    useEffect(() => {
        function onKey(e: KeyboardEvent): void {
            if (e.key === 'Escape') {
                e.stopPropagation();
                if (onCloseRef.current) {
                    onCloseRef.current();
                }
            }
        }
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); };
    }, []);

    return createPortal(
        <div
            className="modal-backdrop"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && onClose) {
                    onClose();
                }
            }}
        >
            <div
                className={'modal' + (wide ? ' wide' : '') + (className ? ' ' + className : '')}
                role="dialog"
                aria-modal="true"
                aria-label={title}
            >
                <div className="modal-header">
                    <h2 className="modal-title">{title}</h2>
                    <button className="modal-close" onClick={onClose} title="Close (Esc)" type="button">
                        <Icon name="close" size={16} />
                    </button>
                </div>
                <div className="modal-body">{children}</div>
                {footer ? <div className="modal-footer">{footer}</div> : null}
            </div>
        </div>,
        document.body
    );
}
