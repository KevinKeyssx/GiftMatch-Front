<script lang="ts">
	import { PinInput as BitsPinInput, REGEXP_ONLY_DIGITS } from 'bits-ui';

	interface Props {
		value?            : string;
		maxlength?        : number;
		pattern?          : string;
		inputmode?        : 'numeric' | 'text' | 'tel' | 'decimal';
		disabled?         : boolean;
		required?         : boolean;
		id?               : string;
		ariaLabel?        : string;
		className?        : string;
		pasteTransformer? : ( text: string ) => string;
		onValueChange?    : ( nextValue: string ) => void;
		onComplete?       : ( completedValue: string ) => void;
	}

	let {
		value = $bindable( '' ),
		maxlength = 4,
		pattern = REGEXP_ONLY_DIGITS,
		inputmode = 'numeric',
		disabled = false,
		required = false,
		id,
		ariaLabel = 'Código PIN',
		className = '',
		pasteTransformer,
		onValueChange,
		onComplete,
	}: Props = $props();

	function handleValueChange( nextValue: string ): void {
		value = nextValue;
		onValueChange?.( nextValue );
	}

	function handleComplete( ...args: unknown[] ): void {
		const raw = args[ 0 ];
		const completed = typeof raw === 'string' ? raw : value;
		onComplete?.( completed );
	}

	function defaultPasteTransformer( pastedText: string ): string {
		if ( pasteTransformer ) {
			return pasteTransformer( pastedText );
		}
		if ( pattern === REGEXP_ONLY_DIGITS ) {
			return pastedText.replace( /\D/g, '' ).slice( 0, maxlength );
		}
		return pastedText.trim().slice( 0, maxlength );
	}
</script>

<BitsPinInput.Root
	bind:value
	{maxlength}
	{pattern}
	{inputmode}
	{disabled}
	{required}
	inputId={id}
	aria-label={ariaLabel}
	pasteTransformer={defaultPasteTransformer}
	onValueChange={handleValueChange}
	onComplete={handleComplete}
	class="group/pin inline-flex items-center gap-2.5 has-disabled:opacity-50 {className}"
>
	{#snippet children( { cells } )}
		{#each cells as cell, idx ( idx )}
			<BitsPinInput.Cell
				{cell}
				class="relative flex h-11 w-11 items-center justify-center rounded-xl border font-mono text-base font-bold tracking-wider select-none transition-all duration-150 {cell.isActive
					? 'border-rose-600 dark:border-amber-400 ring-3 ring-rose-500/20 dark:ring-amber-400/20 bg-white dark:bg-slate-900 text-stone-900 dark:text-stone-50 shadow-sm'
					: cell.char
						? 'border-stone-300 dark:border-white/25 bg-white/95 dark:bg-slate-950/85 text-stone-900 dark:text-stone-50'
						: 'border-stone-300/90 dark:border-white/15 bg-stone-50/90 dark:bg-slate-950/70 text-stone-400 dark:text-stone-500 hover:border-rose-400/60 dark:hover:border-amber-400/40'}"
			>
				{#if cell.char !== null && cell.char !== undefined && cell.char !== ''}
					<span>{cell.char}</span>
				{:else}
					<span class="h-1.5 w-1.5 rounded-full bg-stone-300/80 dark:bg-white/20" aria-hidden="true"></span>
				{/if}

				{#if cell.hasFakeCaret}
					<div
						class="pointer-events-none absolute inset-0 flex items-center justify-center"
						aria-hidden="true"
					>
						<div class="h-5 w-0.5 rounded-full bg-rose-600 dark:bg-amber-400 animate-pulse"></div>
					</div>
				{/if}
			</BitsPinInput.Cell>
		{/each}
	{/snippet}
</BitsPinInput.Root>
