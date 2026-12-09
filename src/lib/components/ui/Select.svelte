<script lang="ts">
  import { Select } from 'bits-ui';
  import { Check, ChevronDown } from 'lucide-svelte';

  export interface SelectOption {
    readonly value     : string;
    readonly label     : string;
    readonly disabled? : boolean;
  }

  interface Props {
    value?         : string;
    options        : readonly SelectOption[];
    placeholder?   : string;
    id?            : string;
    ariaLabel?     : string;
    disabled?      : boolean;
    required?      : boolean;
    className?     : string;
    onValueChange? : ( nextValue: string ) => void;
  }

  let {
    value = $bindable( '' ),
    options,
    placeholder = 'Selecciona una opción...',
    id,
    ariaLabel,
    disabled = false,
    required = false,
    className = '',
    onValueChange,
  }: Props = $props();

  let selectedOption = $derived(
    options.find( ( opt ) => opt.value === value ) ?? null,
  );

  function handleChange( nextValue: string ): void {
    value = nextValue;
    onValueChange?.( nextValue );
  }
</script>

<Select.Root
  type="single"
  {value}
  onValueChange={handleChange}
  items={options.map( ( opt ) => ({
    value    : opt.value,
    label    : opt.label,
    disabled : opt.disabled,
  }) )}
  {disabled}
  {required}
>
  <Select.Trigger
    {id}
    aria-label={ariaLabel}
    class="group flex items-center justify-between gap-2 w-full px-3.5 py-2.5 rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/90 dark:bg-slate-950/75 text-sm text-left text-stone-900 dark:text-stone-100 hover:border-rose-400/70 dark:hover:border-amber-400/50 focus:border-rose-600 dark:focus:border-amber-400 focus:ring-3 focus:ring-rose-500/15 dark:focus:ring-amber-400/15 focus:outline-none transition-all disabled:opacity-50 {className}"
  >
    <span class="truncate {selectedOption ? 'text-stone-900 dark:text-stone-100 font-medium' : 'text-stone-400 dark:text-stone-500'}">
      {selectedOption ? selectedOption.label : placeholder}
    </span>
    <ChevronDown class="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
  </Select.Trigger>

  <Select.Portal>
    <Select.Content
      sideOffset={6}
      class="z-[70] min-w-[var(--bits-select-anchor-width)] atelier-card rounded-xl p-1.5 shadow-2xl border border-stone-200/90 dark:border-white/15 animate-pop-in"
    >
      <Select.Viewport class="max-h-60 overflow-y-auto space-y-0.5">
        {#each options as opt ( opt.value )}
          <Select.Item
            value={opt.value}
            label={opt.label}
            disabled={opt.disabled}
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-stone-800 dark:text-stone-200 cursor-pointer select-none outline-none data-[highlighted]:bg-rose-500/12 dark:data-[highlighted]:bg-amber-400/15 data-[highlighted]:text-rose-800 dark:data-[highlighted]:text-amber-200 data-[selected]:font-semibold data-[disabled]:opacity-40 data-[disabled]:pointer-events-none transition-colors"
          >
            {#snippet children({ selected })}
              <span class="truncate">{opt.label}</span>
              {#if selected}
                <Check class="w-4 h-4 text-rose-700 dark:text-amber-300 shrink-0" />
              {/if}
            {/snippet}
          </Select.Item>
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
