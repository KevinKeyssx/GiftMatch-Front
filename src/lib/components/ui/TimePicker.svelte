<script lang="ts">
  import { Time } from '@internationalized/date';
  import { TimeField } from 'bits-ui';
  import { Clock, X } from 'lucide-svelte';

  interface Props {
    value?        : string;
    id?           : string;
    label?        : string;
    disabled?     : boolean;
    required?     : boolean;
    clearable?    : boolean;
    className?    : string;
    onValueChange?: ( nextTime: string ) => void;
  }

  let {
    value = $bindable( '' ),
    id,
    label,
    disabled = false,
    required = false,
    clearable = true,
    className = '',
    onValueChange,
  }: Props = $props();

  function safeParseTime( raw: string ): Time | undefined {
    const clean = raw.trim();
    if ( !/^([01]\d|2[0-3]):[0-5]\d$/.test( clean ) ) return undefined;
    const [ hh, mm ] = clean.split( ':' ).map( Number );
    return new Time( hh, mm );
  }

  function formatTime( t: Time | undefined ): string {
    if ( !t ) return '';
    return `${String( t.hour ).padStart( 2, '0' )}:${String( t.minute ).padStart( 2, '0' )}`;
  }

  let internalValue = $state<Time | undefined>( safeParseTime( value ) );
  let placeholder = $state<Time>( new Time( 19, 0 ) );

  $effect( () => {
    const parsed = safeParseTime( value );
    if ( formatTime( parsed ) !== formatTime( internalValue ) ) {
      internalValue = parsed;
    }
  });

  function handleInternalChange( next: Time | undefined ): void {
    internalValue = next;
    const nextStr = formatTime( next );
    if ( value !== nextStr ) {
      value = nextStr;
    }
    onValueChange?.( nextStr );
  }

  function handleClear(): void {
    internalValue = undefined;
    value = '';
    onValueChange?.( '' );
  }
</script>

<TimeField.Root
  value={internalValue}
  onValueChange={handleInternalChange}
  bind:placeholder
  locale="es"
  hourCycle={24}
  granularity="minute"
  {disabled}
  {required}
>
  <div class="w-full {className}">
    {#if label}
      <TimeField.Label
        class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5 select-none"
      >
        {label}
      </TimeField.Label>
    {/if}

    <TimeField.Input
      {id}
      class="flex items-center w-full px-3.5 py-2 rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/90 dark:bg-slate-950/75 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100 focus-within:border-rose-600 dark:focus-within:border-amber-400 focus-within:ring-3 focus-within:ring-rose-500/15 dark:focus-within:ring-amber-400/15 transition-all select-none"
    >
      {#snippet children({ segments })}
        <Clock class="w-4 h-4 text-amber-700 dark:text-amber-300 mr-2 shrink-0" />
        <div class="flex items-center flex-1 min-w-0">
          {#each segments as { part, value: segValue }, idx ( part + idx )}
            {#if part === 'literal'}
              <TimeField.Segment
                {part}
                class="px-0.5 text-stone-400 dark:text-stone-500"
              >
                {segValue}
              </TimeField.Segment>
            {:else}
              <TimeField.Segment
                {part}
                class="rounded-md px-1 py-0.5 hover:bg-stone-100 dark:hover:bg-white/10 focus:bg-rose-500/15 dark:focus:bg-amber-400/20 focus:text-rose-800 dark:focus:text-amber-200 focus:outline-none aria-[valuetext=Empty]:text-stone-400 dark:aria-[valuetext=Empty]:text-stone-500"
              >
                {segValue}
              </TimeField.Segment>
            {/if}
          {/each}
        </div>

        {#if clearable && !required && value && !disabled}
          <button
            type="button"
            onclick={handleClear}
            class="ml-1 inline-flex items-center justify-center w-6 h-6 rounded-md text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors shrink-0"
            aria-label="Limpiar hora"
            title="Quitar hora"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        {/if}
      {/snippet}
    </TimeField.Input>
  </div>
</TimeField.Root>
