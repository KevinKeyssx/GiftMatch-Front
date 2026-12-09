<script lang="ts">
  import { CalendarDate, type DateValue, parseDate } from '@internationalized/date';
  import { DatePicker } from 'bits-ui';
  import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-svelte';

  interface Props {
    value?       : string;
    id?          : string;
    label?       : string;
    disabled?    : boolean;
    required?    : boolean;
    className?   : string;
    onValueChange?: ( nextIso: string ) => void;
  }

  let {
    value = $bindable( '' ),
    id,
    label,
    disabled = false,
    required = false,
    className = '',
    onValueChange,
  }: Props = $props();

  function safeParseIsoDate( raw: string ): CalendarDate | undefined {
    const clean = raw.trim();
    if ( !/^\d{4}-\d{2}-\d{2}$/.test( clean ) ) return undefined;
    try {
      return parseDate( clean );
    } catch {
      return undefined;
    }
  }

  let internalValue = $state<DateValue | undefined>( safeParseIsoDate( value ) );

  $effect( () => {
    const parsed = safeParseIsoDate( value );
    if ( parsed?.toString() !== internalValue?.toString() ) {
      internalValue = parsed;
    }
  });

  function handleInternalChange( next: DateValue | undefined ): void {
    internalValue = next;
    const nextIso = next ? next.toString() : '';
    if ( value !== nextIso ) {
      value = nextIso;
    }
    onValueChange?.( nextIso );
  }
</script>

<DatePicker.Root
  value={internalValue}
  onValueChange={handleInternalChange}
  locale="es"
  weekStartsOn={1}
  weekdayFormat="short"
  fixedWeeks={true}
  granularity="day"
  {disabled}
  {required}
>
  <div class="w-full {className}">
    {#if label}
      <DatePicker.Label
        class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5 select-none"
      >
        {label}
      </DatePicker.Label>
    {/if}

    <DatePicker.Input
      {id}
      class="flex items-center w-full px-3.5 py-2 rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/90 dark:bg-slate-950/75 text-sm font-mono tabular-nums text-stone-900 dark:text-stone-100 focus-within:border-rose-600 dark:focus-within:border-amber-400 focus-within:ring-3 focus-within:ring-rose-500/15 dark:focus-within:ring-amber-400/15 transition-all select-none"
    >
      {#snippet children({ segments })}
        <div class="flex items-center flex-1 min-w-0">
          {#each segments as { part, value: segValue }, idx ( part + idx )}
            {#if part === 'literal'}
              <DatePicker.Segment
                {part}
                class="px-0.5 text-stone-400 dark:text-stone-500"
              >
                {segValue}
              </DatePicker.Segment>
            {:else}
              <DatePicker.Segment
                {part}
                class="rounded-md px-1 py-0.5 hover:bg-stone-100 dark:hover:bg-white/10 focus:bg-rose-500/15 dark:focus:bg-amber-400/20 focus:text-rose-800 dark:focus:text-amber-200 focus:outline-none aria-[valuetext=Empty]:text-stone-400 dark:aria-[valuetext=Empty]:text-stone-500"
              >
                {segValue}
              </DatePicker.Segment>
            {/if}
          {/each}
        </div>

        <DatePicker.Trigger
          class="ml-2 inline-flex items-center justify-center w-7 h-7 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-50 dark:hover:bg-white/10 transition-colors shrink-0"
          aria-label="Abrir calendario"
        >
          <CalendarIcon class="w-4 h-4" />
        </DatePicker.Trigger>
      {/snippet}
    </DatePicker.Input>

    <DatePicker.Portal>
      <DatePicker.Content
        sideOffset={8}
        class="z-[70] atelier-card rounded-2xl p-4 shadow-2xl border border-stone-200/90 dark:border-white/15 animate-pop-in w-[296px]"
      >
        <DatePicker.Calendar>
          {#snippet children({ months, weekdays })}
            <DatePicker.Header class="flex items-center justify-between pb-3">
              <DatePicker.PrevButton
                class="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
                aria-label="Mes anterior"
              >
                <ChevronLeft class="w-4 h-4" />
              </DatePicker.PrevButton>

              <DatePicker.Heading class="font-display text-sm font-semibold capitalize text-stone-900 dark:text-stone-50" />

              <DatePicker.NextButton
                class="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
                aria-label="Mes siguiente"
              >
                <ChevronRight class="w-4 h-4" />
              </DatePicker.NextButton>
            </DatePicker.Header>

            {#each months as month ( month.value.toString() )}
              <DatePicker.Grid class="w-full border-collapse select-none">
                <DatePicker.GridHead>
                  <DatePicker.GridRow class="flex justify-between mb-1">
                    {#each weekdays as weekday, wIdx ( wIdx )}
                      <DatePicker.HeadCell class="w-9 text-center text-[11px] font-semibold uppercase text-stone-400 dark:text-stone-500">
                        {weekday.slice( 0, 2 )}
                      </DatePicker.HeadCell>
                    {/each}
                  </DatePicker.GridRow>
                </DatePicker.GridHead>

                <DatePicker.GridBody class="space-y-1">
                  {#each month.weeks as weekDates, weekIdx ( weekIdx )}
                    <DatePicker.GridRow class="flex justify-between">
                      {#each weekDates as date ( date.toString() )}
                        <DatePicker.Cell {date} month={month.value} class="p-0 text-center">
                          <DatePicker.Day
                            class="inline-flex items-center justify-center w-9 h-9 rounded-xl text-xs font-mono tabular-nums text-stone-800 dark:text-stone-200 hover:bg-rose-500/12 dark:hover:bg-amber-400/15 data-[today]:ring-1 data-[today]:ring-rose-500/60 dark:data-[today]:ring-amber-400/60 data-[selected]:bg-gradient-to-r data-[selected]:from-rose-700 data-[selected]:to-amber-600 data-[selected]:text-white data-[selected]:font-semibold data-[outside-month]:opacity-30 data-[disabled]:opacity-25 data-[disabled]:pointer-events-none transition-all cursor-pointer"
                          />
                        </DatePicker.Cell>
                      {/each}
                    </DatePicker.GridRow>
                  {/each}
                </DatePicker.GridBody>
              </DatePicker.Grid>
            {/each}
          {/snippet}
        </DatePicker.Calendar>
      </DatePicker.Content>
    </DatePicker.Portal>
  </div>
</DatePicker.Root>
