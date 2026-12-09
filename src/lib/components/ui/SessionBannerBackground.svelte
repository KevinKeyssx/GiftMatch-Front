<script lang="ts">
    import { VALIDATION_PATTERNS } from '../../../domain/constants/ValidationConstraints.ts';

    interface Props {
        imageUrl?	: string;
    }

    let { imageUrl = '' }: Props = $props();

    let safeUrl = $derived<string>(
        VALIDATION_PATTERNS.GIFT_IMAGE_URL.test( imageUrl.trim() )
            ? imageUrl.trim()
            : '',
    );
</script>

{#if safeUrl}
    <img
        src={safeUrl}
        alt=""
        aria-hidden="true"
        class="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none transition-opacity duration-300"
    />
    <div
        aria-hidden="true"
        class="absolute inset-0 pointer-events-none bg-gradient-to-br from-[#FDFBF7]/90 via-white/82 to-amber-50/76 dark:from-[#0E111B]/86 dark:via-[#121625]/80 dark:to-[#1C1418]/74 backdrop-blur-[1.5px]"
    ></div>
{/if}
