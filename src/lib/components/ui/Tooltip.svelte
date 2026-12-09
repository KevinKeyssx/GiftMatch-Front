<script lang="ts">
    import { Tooltip } from 'bits-ui';
    import type { Snippet } from 'svelte';

    type TooltipSide = 'top' | 'right' | 'bottom' | 'left';
    type TooltipAlign = 'start' | 'center' | 'end';

    interface Props {
        text?           : string;
        title?          : string;
        content?        : Snippet;
        children        : Snippet;
        side?           : TooltipSide;
        align?          : TooltipAlign;
        sideOffset?     : number;
        delayDuration?  : number;
        disabled?       : boolean;
        focusable?      : boolean;
        className?      : string;
        contentClass?   : string;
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

    function sanitizeTriggerProps(
        rawProps: Record<string | symbol, unknown>,
    ): Record<string | symbol, unknown> {
        const cleanedProps: Record<string | symbol, unknown> = {};
        for ( const key of Reflect.ownKeys( rawProps ) ) {
            if ( key === 'type' || key === 'disabled' || key === 'tabindex' ) continue;
            cleanedProps[ key ] = rawProps[ key ];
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
                    {@const handleFocus = typeof props.onfocus === 'function' ? props.onfocus : undefined}
                    {@const handleBlur = typeof props.onblur === 'function' ? props.onblur : undefined}
                    {#if focusable}
                        <button
                            {...props}
                            type="button"
                            class="inline-flex items-center bg-transparent border-0 p-0 text-inherit {className}"
                        >
                            {@render children()}
                        </button>
                    {:else}
                        {@const spanProps = sanitizeTriggerProps( props as Record<string | symbol, unknown> )}
                        <span
                            {...spanProps}
                            onfocusin={( e ) => handleFocus?.( e )}
                            onfocusout={( e ) => handleBlur?.( e )}
                            class="inline-flex items-center {className}"
                        >
                            {@render children()}
                        </span>
                    {/if}
                {/snippet}
            </Tooltip.Trigger>

            <Tooltip.Portal>
                <Tooltip.Content
                    {side}
                    {align}
                    {sideOffset}
                    strategy="fixed"
                    collisionPadding={12}
                    class="z-80 max-w-xs pointer-events-none focus:outline-none"
                >
                    <Tooltip.Arrow class="text-white/95 dark:text-slate-950/95" />
                    <div
                        class="rounded-xl border border-stone-200/95 dark:border-white/15 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl px-3.5 py-2.5 text-xs text-stone-700 dark:text-stone-200 shadow-xl shadow-stone-900/15 dark:shadow-black/60 animate-pop-in {contentClass}"
                    >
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
                    </div>
                </Tooltip.Content>
            </Tooltip.Portal>
        </Tooltip.Root>
    </Tooltip.Provider>
{/if}
