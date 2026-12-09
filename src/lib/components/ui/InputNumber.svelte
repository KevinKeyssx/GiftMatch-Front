<script lang="ts" generics="T extends number | null = number | null">
    import { Minus, Plus } from 'lucide-svelte';

    interface AccelerationStep {
        delayMs		: number;
        multiplier	: number;
    }

    interface Props {
        value?			: T;
        min?			: number;
        max?			: number;
        step?			: number;
        allowDecimal?	: boolean;
        nullable?		: boolean;
        placeholder?	: string;
        id?				: string;
        ariaLabel?		: string;
        disabled?		: boolean;
        required?		: boolean;
        prefix?			: string;
        suffix?			: string;
        className?		: string;
        inputClassName?	: string;
        onValueChange?	: ( nextValue: T ) => void;
    }

    let {
        value = $bindable() as T,
        min,
        max,
        step = 1,
        allowDecimal = false,
        nullable = false,
        placeholder = '',
        id,
        ariaLabel,
        disabled = false,
        required = false,
        prefix = '',
        suffix = '',
        className = '',
        inputClassName = '',
        onValueChange,
    }: Props = $props();

    const INITIAL_HOLD_DELAY_MS = 360;

    let draftText = $state<string>( formatNumericValue( value ) );
    let isFocused = $state<boolean>( false );
    let holdingDirection = $state<-1 | 1 | null>( null );
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let holdStartedAt = 0;
    let pointerTriggered = false;

    function formatNumericValue( raw: number | null | undefined ): string {
        if ( raw === null || raw === undefined || !Number.isFinite( raw ) ) {
            return '';
        }
        return String( raw );
    }

    function getDecimalPlaces( num: number ): number {
        if ( !Number.isFinite( num ) ) return 0;
        const text = num.toString().toLowerCase();
        if ( text.includes( 'e-' ) ) {
            const [ basePart, expPart ] = text.split( 'e-' );
            const fracLen = basePart.includes( '.' ) ? basePart.split( '.' )[ 1 ].length : 0;
            return fracLen + Number( expPart );
        }
        const dotIndex = text.indexOf( '.' );
        return dotIndex === -1 ? 0 : text.length - dotIndex - 1;
    }

    function roundCleanly( num: number, precisionDecimals: number ): number {
        const cappedDecimals = Math.min( Math.max( precisionDecimals, 0 ), 6 );
        const factor = 10 ** cappedDecimals;
        return Math.round( ( num + Number.EPSILON ) * factor ) / factor;
    }

    function clampNumeric( raw: number ): number {
        let clamped = raw;
        if ( min !== undefined && clamped < min ) clamped = min;
        if ( max !== undefined && clamped > max ) clamped = max;
        return clamped;
    }

    function normalizeAndClamp( raw: number, baseNum: number | null = null ): number {
        const decimals = Math.max(
            getDecimalPlaces( step ),
            baseNum !== null ? getDecimalPlaces( baseNum ) : 0,
            allowDecimal ? 2 : 0,
        );
        const next = allowDecimal ? roundCleanly( raw, decimals ) : Math.round( raw );
        return clampNumeric( next );
    }

    function parseDraftNumber( raw: string ): number | null {
        const clean = raw.trim().replace( ',', '.' );
        if ( !clean || clean === '-' || clean === '.' || clean === '-.' ) {
            return null;
        }
        const parsed = Number( clean );
        if ( !Number.isFinite( parsed ) ) {
            return null;
        }
        return parsed;
    }

    function sanitizeInputText( raw: string ): string {
        const allowNegative = min === undefined || min < 0;
        let result = '';
        let hasDecimalSeparator = false;

        for ( let i = 0; i < raw.length; i += 1 ) {
            const ch = raw[ i ];
            if ( ch >= '0' && ch <= '9' ) {
                result += ch;
                continue;
            }
            if ( ch === '-' && allowNegative && result.length === 0 ) {
                result += ch;
                continue;
            }
            if ( allowDecimal && ( ch === '.' || ch === ',' ) && !hasDecimalSeparator ) {
                result += '.';
                hasDecimalSeparator = true;
            }
        }

        return result;
    }

    function commitValue( nextValue: number | null, syncDraft = true ): void {
        const typedNext = nextValue as T;
        if ( value !== typedNext ) {
            value = typedNext;
            onValueChange?.( typedNext );
        }
        if ( syncDraft ) {
            draftText = formatNumericValue( nextValue );
        }
    }

    let currentNumeric = $derived<number | null>(
        typeof value === 'number' && Number.isFinite( value ) ? value : null,
    );

    let effectiveNumeric = $derived<number | null>(
        isFocused ? parseDraftNumber( draftText ) : currentNumeric,
    );

    let canDecrement = $derived<boolean>(
        !disabled && ( effectiveNumeric === null || min === undefined || effectiveNumeric > min ),
    );

    let canIncrement = $derived<boolean>(
        !disabled && ( effectiveNumeric === null || max === undefined || effectiveNumeric < max ),
    );

    $effect( () => {
        if ( !isFocused ) {
            const nextText = formatNumericValue( currentNumeric );
            if ( draftText !== nextText ) {
                draftText = nextText;
            }
        }
    });

    $effect( () => {
        return () => {
            stopHold();
        };
    });

    function getAccelerationProfile( elapsedMs: number ): AccelerationStep {
        const safeStep = step > 0 ? step : 1;
        const spanSteps =
            min !== undefined && max !== undefined
                ? Math.abs( max - min ) / safeStep
                : Infinity;
        const canAccelerateStep = spanSteps >= 25;
        const canBoostHigh = spanSteps >= 250;

        if ( elapsedMs < 900 ) {
            return {
                delayMs		: 105,
                multiplier	: 1,
            };
        }
        if ( elapsedMs < 1800 ) {
            return {
                delayMs		: 65,
                multiplier	: canAccelerateStep ? 2 : 1,
            };
        }
        if ( elapsedMs < 3000 ) {
            return {
                delayMs		: 45,
                multiplier	: canBoostHigh ? 5 : canAccelerateStep ? 2 : 1,
            };
        }
        return {
            delayMs		: 35,
            multiplier	: canBoostHigh ? 10 : canAccelerateStep ? 5 : 1,
        };
    }

    function applyStep( direction: -1 | 1, multiplier: number ): boolean {
        if ( disabled ) return false;

        const safeStep = step > 0 ? step : 1;
        const base = isFocused ? parseDraftNumber( draftText ) : currentNumeric;

        let nextRaw: number;
        if ( base === null ) {
            if ( direction === 1 ) {
                nextRaw = min !== undefined && min > 0 ? min : safeStep;
            } else {
                nextRaw = min !== undefined ? min : 0;
            }
        } else {
            nextRaw = base + direction * safeStep * multiplier;
        }

        const nextClamped = normalizeAndClamp( nextRaw, base );
        commitValue( nextClamped, true );

        if ( direction === -1 && min !== undefined && nextClamped <= min ) {
            return false;
        }
        if ( direction === 1 && max !== undefined && nextClamped >= max ) {
            return false;
        }
        return true;
    }

    function scheduleHoldTick( direction: -1 | 1, delayMs: number ): void {
        holdTimer = setTimeout( () => {
            if ( disabled || holdingDirection !== direction ) {
                stopHold();
                return;
            }

            const profile = getAccelerationProfile( Date.now() - holdStartedAt );
            const canContinue = applyStep( direction, profile.multiplier );

            if ( canContinue && holdingDirection === direction ) {
                scheduleHoldTick( direction, profile.delayMs );
            } else {
                stopHold();
            }
        }, delayMs );
    }

    function stopHold(): void {
        if ( holdTimer !== null ) {
            clearTimeout( holdTimer );
            holdTimer = null;
        }
        holdingDirection = null;
    }

    function handleButtonPointerDown( e: PointerEvent, direction: -1 | 1 ): void {
        if ( disabled || e.button !== 0 ) return;
        if ( direction === -1 && !canDecrement ) return;
        if ( direction === 1 && !canIncrement ) return;

        e.preventDefault();
        stopHold();
        pointerTriggered = true;
        holdingDirection = direction;
        holdStartedAt = Date.now();

        const canContinue = applyStep( direction, 1 );
        if ( canContinue ) {
            scheduleHoldTick( direction, INITIAL_HOLD_DELAY_MS );
        } else {
            stopHold();
        }
    }

    function handleButtonClick( direction: -1 | 1 ): void {
        if ( pointerTriggered ) {
            pointerTriggered = false;
            return;
        }
        applyStep( direction, 1 );
    }

    function handleInput( e: Event & { currentTarget: HTMLInputElement } ): void {
        const sanitized = sanitizeInputText( e.currentTarget.value );
        if ( e.currentTarget.value !== sanitized ) {
            e.currentTarget.value = sanitized;
        }
        draftText = sanitized;

        const parsed = parseDraftNumber( sanitized );
        if ( parsed === null ) {
            if ( nullable && sanitized === '' ) {
                commitValue( null, false );
            }
            return;
        }

        const nextNum = allowDecimal ? parsed : Math.round( parsed );
        commitValue( clampNumeric( nextNum ), false );
    }

    function handleFocus(): void {
        isFocused = true;
    }

    function handleBlur(): void {
        isFocused = false;
        const parsed = parseDraftNumber( draftText );

        if ( parsed === null ) {
            if ( nullable ) {
                commitValue( null, true );
                return;
            }
            const fallback = currentNumeric !== null ? clampNumeric( currentNumeric ) : clampNumeric( min ?? 0 );
            commitValue( fallback, true );
            return;
        }

        const normalized = normalizeAndClamp( parsed, parsed );
        commitValue( normalized, true );
    }

    function handleInputKeydown( e: KeyboardEvent ): void {
        if ( disabled ) return;

        const multiplier = e.shiftKey ? 10 : 1;
        if ( e.key === 'ArrowUp' ) {
            e.preventDefault();
            applyStep( 1, multiplier );
            return;
        }
        if ( e.key === 'ArrowDown' ) {
            e.preventDefault();
            applyStep( -1, multiplier );
        }
    }
</script>

<svelte:window
    onpointerup={stopHold}
    onpointercancel={stopHold}
    onblur={stopHold}
/>

<div
    class="group flex items-stretch w-full rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/90 dark:bg-slate-950/75 text-stone-900 dark:text-stone-100 hover:border-rose-400/70 dark:hover:border-amber-400/50 focus-within:border-rose-600 dark:focus-within:border-amber-400 focus-within:ring-3 focus-within:ring-rose-500/15 dark:focus-within:ring-amber-400/15 transition-all overflow-hidden {disabled ? 'opacity-55 pointer-events-none' : ''} {className}"
>
    <button
        type="button"
        disabled={!canDecrement}
        onpointerdown={( e ) => handleButtonPointerDown( e, -1 )}
        onpointerleave={stopHold}
        onclick={() => handleButtonClick( -1 )}
        aria-label="Disminuir valor"
        title="Mantén presionado para bajar más rápido"
        class="flex items-center justify-center w-9 shrink-0 border-r border-stone-200/85 dark:border-white/10 transition-all select-none touch-none cursor-pointer disabled:opacity-35 disabled:pointer-events-none {holdingDirection === -1
            ? 'bg-rose-500/18 dark:bg-amber-400/22 text-rose-700 dark:text-amber-300 scale-95'
            : 'bg-stone-50/85 dark:bg-white/[0.03] text-stone-600 dark:text-stone-300 hover:bg-rose-500/12 dark:hover:bg-amber-400/15 hover:text-rose-700 dark:hover:text-amber-300 active:scale-95'}"
    >
        <Minus class="w-3.5 h-3.5" />
    </button>

    <div class="flex items-center flex-1 min-w-0">
        {#if prefix}
            <span class="pl-2.5 text-xs font-mono text-stone-400 dark:text-stone-500 select-none shrink-0">
                {prefix}
            </span>
        {/if}

        <input
            {id}
            type="text"
            inputmode={allowDecimal ? 'decimal' : 'numeric'}
            role="spinbutton"
            aria-label={ariaLabel}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={effectiveNumeric ?? undefined}
            {placeholder}
            {disabled}
            {required}
            value={draftText}
            oninput={handleInput}
            onfocus={handleFocus}
            onblur={handleBlur}
            onkeydown={handleInputKeydown}
            class="w-full min-w-0 bg-transparent px-2.5 py-2 text-center text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus-visible:outline-none {inputClassName}"
        />

        {#if suffix}
            <span class="pr-2.5 text-xs font-sans text-stone-400 dark:text-stone-500 select-none shrink-0">
                {suffix}
            </span>
        {/if}
    </div>

    <button
        type="button"
        disabled={!canIncrement}
        onpointerdown={( e ) => handleButtonPointerDown( e, 1 )}
        onpointerleave={stopHold}
        onclick={() => handleButtonClick( 1 )}
        aria-label="Aumentar valor"
        title="Mantén presionado para subir más rápido"
        class="flex items-center justify-center w-9 shrink-0 border-l border-stone-200/85 dark:border-white/10 transition-all select-none touch-none cursor-pointer disabled:opacity-35 disabled:pointer-events-none {holdingDirection === 1
            ? 'bg-rose-500/18 dark:bg-amber-400/22 text-rose-700 dark:text-amber-300 scale-95'
            : 'bg-stone-50/85 dark:bg-white/[0.03] text-stone-600 dark:text-stone-300 hover:bg-rose-500/12 dark:hover:bg-amber-400/15 hover:text-rose-700 dark:hover:text-amber-300 active:scale-95'}"
    >
        <Plus class="w-3.5 h-3.5" />
    </button>
</div>
