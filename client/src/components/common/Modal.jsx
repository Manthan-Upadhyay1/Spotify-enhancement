import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn.js';

export function Modal({ open, onOpenChange, title, description, children, maxWidth = 'max-w-md' }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[92vw] -translate-x-1/2 -translate-y-1/2 studio-glass rounded-2xl p-6 shadow-2xl focus:outline-none',
            maxWidth
          )}
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              {title && <Dialog.Title className="text-lg font-bold text-[#F3F5F8]">{title}</Dialog.Title>}
              {description && <Dialog.Description className="text-sm text-[#A1ABB8] mt-1">{description}</Dialog.Description>}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="p-1.5 rounded-lg text-[#A1ABB8] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={18} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
