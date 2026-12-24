import { useEffect, useRef, useState } from 'react';

export interface MenuItemDef {
    label?: string;
    shortcut?: string;
    action?: () => void;
    disabled?: boolean;
    divider?: boolean;
}

export interface MenuDef {
    label: string;
    items: MenuItemDef[];
}

interface MenuBarProps {
    menus: MenuDef[];
}

export function MenuBar({ menus }: MenuBarProps) {
    const [open, setOpen] = useState<string | null>(null);
    const barRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!open) {
            return undefined;
        }
        function onDown(e: MouseEvent): void {
            if (barRef.current && !barRef.current.contains(e.target as Node)) {
                setOpen(null);
            }
        }
        document.addEventListener('mousedown', onDown);
        return () => { document.removeEventListener('mousedown', onDown); };
    }, [open]);

    return (
        <div className="menubar" ref={barRef}>
            {menus.map((menu) => {
                const isOpen = open === menu.label;
                return (
                    <div className="menu" key={menu.label}>
                        <button
                            className={'menu-title' + (isOpen ? ' open' : '')}
                            onClick={() => { setOpen(isOpen ? null : menu.label); }}
                            onMouseEnter={() => { if (open) { setOpen(menu.label); } }}
                        >
                            {menu.label}
                        </button>
                        {isOpen ? (
                            <div className="menu-dropdown">
                                {menu.items.map((item, index) => {
                                    if (item.divider) {
                                        return <div className="menu-divider" key={'div' + index} />;
                                    }
                                    return (
                                        <button
                                            key={item.label}
                                            className="menu-item"
                                            disabled={!!item.disabled}
                                            onClick={() => {
                                                setOpen(null);
                                                if (item.action) {
                                                    item.action();
                                                }
                                            }}
                                        >
                                            <span>{item.label}</span>
                                            {item.shortcut ? <span className="menu-shortcut">{item.shortcut}</span> : null}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
}
