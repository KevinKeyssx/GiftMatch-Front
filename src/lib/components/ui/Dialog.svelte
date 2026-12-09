<script lang="ts">
    import { Dialog } from 'bits-ui';
    import { X } from 'lucide-svelte';
    import type { Snippet } from 'svelte';

    interface Props {
        open?           : boolean;
        onOpenChange?   : ( nextOpen: boolean ) => void;
        title           : string;
        description?    : string;
        maxWidthClass?  : string;
        closeDisabled?  : boolean;
        showClose?      : boolean;
        headerIcon?     : Snippet;
        children        : Snippet;
        footer?         : Snippet;
        bodyClass?      : string;
        contentClass?   : string;
    }

    let {
        open = $bindable( false ),
        onOpenChange,
        title,
        description = '',
        maxWidthClass = 'max-w-xl',
        closeDisabled = false,
        showClose = true,
        headerIcon,
        children,
        footer,
        bodyClass = 'p-6 space-y-5 overflow-y-auto',
        contentClass = '',
    }: Props = $props();

    function handleOpenChange( nextOpen: boolean ): void {
        if ( closeDisabled && !nextOpen ) return;
        open = nextOpen;
        onOpenChange?.( nextOpen );
    }
</script>

<Dialog.Root {open} onOpenChange={handleOpenChange}>
    <Dialog.Portal>
        <Dialog.Overlay
            class="fixed inset-0 z-50 bg-stone-950/65 dark:bg-black/80 backdrop-blur-xs transition-opacity data-[state=open]:animate-in data-[state=closed]:animate-out"
        />

        <div class="fixed inset-0 z-[60] flex items-center justify-center p-4 pointer-events-none overflow-y-auto">
            <Dialog.Content
                escapeKeydownBehavior={closeDisabled ? 'ignore' : 'close'}
                interactOutsideBehavior={closeDisabled ? 'ignore' : 'close'}
                class="pointer-events-auto atelier-card w-full {maxWidthClass} max-h-[90vh] rounded-3xl shadow-2xl my-auto flex flex-col overflow-hidden border border-stone-200/90 dark:border-white/15 animate-pop-in focus:outline-none {contentClass}"
            >
                <div class="flex items-start justify-between gap-4 px-6 py-4 border-b border-stone-200/85 dark:border-white/10 shrink-0">
                    <div class="flex items-start gap-3 min-w-0">
                        {#if headerIcon}
                            <div class="shrink-0 mt-0.5">
                                {@render headerIcon()}
                            </div>
                        {/if}
                        <div class="min-w-0">
                            <Dialog.Title class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                                {title}
                            </Dialog.Title>
                            {#if description}
                                <Dialog.Description class="text-xs text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                                    {description}
                                </Dialog.Description>
                            {/if}
                        </div>
                    </div>

                    {#if showClose}
                        <Dialog.Close
                            disabled={closeDisabled}
                            aria-label="Cerrar diálogo"
                            class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                        >
                            <X class="w-5 h-5" />
                        </Dialog.Close>
                    {/if}
                </div>

                <div class="flex-1 min-h-0 {bodyClass}">
                    {@render children()}
                </div>

                {#if footer}
                    <div class="px-6 py-4 border-t border-stone-200/85 dark:border-white/10 bg-stone-50/70 dark:bg-slate-950/55 flex flex-wrap items-center justify-end gap-3 shrink-0">
                        {@render footer()}
                    </div>
                {/if}
            </Dialog.Content>
        </div>
    </Dialog.Portal>
</Dialog.Root>
