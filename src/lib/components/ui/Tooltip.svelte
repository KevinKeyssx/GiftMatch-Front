<script lang="ts">
    import { Tooltip } from 'bits-ui';
    import type { Snippet } from 'svelte';

    type TooltipSide = 'top' | 'right' | 'bottom' | 'left';
    type TooltipAlign = 'start' | 'center' | 'end';

    interface Props {
        text?			: string;
        title?			: string;
        content?		: Snippet;
        children		: Snippet;
        side?			: TooltipSide;
        align?			: TooltipAlign;
        sideOffset?		: number;
        delayDuration?	: number;
        disabled?		: boolean;
        focusable?		: boolean;
        className?		: string;
        contentClass?	: string;
    }

    let {
        text = '',
        title = '',
        content,
        children,
        side = 'top',
        align = 'center',
        sideOffset = 8,
        delayDuration = 180,
        disabled = false,
        focusable = true,
        className = '',
        contentClass = '',
    }: Props = $props();

    let isTooltipDisabled = $derived<boolean>(
        disabled || ( !content && text.trim().length === 0 && title.trim().length === 0 ),
    );

    function sanitizeTriggerProps( rawProps: Record<string, unknown> ): Record<string, unknown> {
        const cleanedProps: Record<string, unknown> = {};
        for ( const [ key, val ] of Object.entries( rawProps ) ) {
            if ( key === 'type' || key === 'disabled' ) continue;
            if ( key === 'tabindex' && !focusable ) continue;
            cleanedProps[ key ] = val;
        }
        return cleanedProps;
    }
</script>

{#if isTooltipDisabled}
    <span class="inline-flex items-center {className}">
        {@render children()}
    </span>
{:else}
    <Tooltip.Provider {delayDuration} skipDelayDuration={250} disableCloseOnTriggerClick={true}>
        <Tooltip.Root {delayDuration} disableCloseOnTriggerClick={true}>
            <Tooltip.Trigger>
                {#snippet child({ props })}
                    {@const spanProps = sanitizeTriggerProps( props )}
                    {@const handleFocus = typeof props.onfocus === 'function' ? props.onfocus : undefined}
                    {@const handleBlur = typeof props.onblur === 'function' ? props.onblur : undefined}
                    <span
                        {...spanProps}
                        onfocusin={( e ) => handleFocus?.( e )}
                        onfocusout={( e ) => handleBlur?.( e )}
                        class="inline-flex items-center {className}"
                    >
                        {@render children()}
                    </span>
                {/snippet}
            </Tooltip.Trigger>

            <Tooltip.Content
                {side}
                {align}
                {sideOffset}
                strategy="fixed"
                collisionPadding={12}
                class="z-80 max-w-xs rounded-xl border border-stone-200/95 dark:border-white/15 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl px-3.5 py-2.5 text-xs text-stone-700 dark:text-stone-200 shadow-xl shadow-stone-900/15 dark:shadow-black/60 animate-pop-in {contentClass}"
            >
                <Tooltip.Arrow class="text-white/95 dark:text-slate-950/95" />
                {#if content}
                    {@render content()}
                {:else}
                    <div class="space-y-1 leading-relaxed">
                        {#if title}
                            <p class="font-semibold text-rose-800 dark:text-amber-300">
                                {title}
                            </p>
                        {/if}
                        {#if text}
                            <p class="text-stone-600 dark:text-stone-300">
                                {text}
                            </p>
                        {/if}
                    </div>
                {/if}
            </Tooltip.Content>
        </Tooltip.Root>
    </Tooltip.Provider>
{/if}
