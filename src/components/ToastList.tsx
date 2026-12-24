import type { Toast } from '../types';

interface ToastListProps {
    toasts: Toast[];
}

export function ToastList({ toasts }: ToastListProps) {
    if (!toasts.length) {
        return null;
    }
    return (
        <div className="toasts" aria-live="polite">
            {toasts.map((toast) => (
                <div className={'toast ' + (toast.kind || 'info')} key={toast.id}>
                    {toast.message}
                </div>
            ))}
        </div>
    );
}
