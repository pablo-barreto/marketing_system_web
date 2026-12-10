'use client';
// Apagado total del sistema (backend: services/system_pause.py, /api/v1/system/pause).
// Apagado: no corre ninguna tarea, no se usa la IA, no se crean ni activan anuncios
// y al apagar se pausan todas las campañas de Meta y LinkedIn.
import { useState } from 'react';
import Swal from 'sweetalert2';
import { useApi } from '../../hooks/useApi';
import { systemService } from '../../services/api';

export function useSystemPause() {
    const { data, refresh } = useApi('/api/v1/system/pause', { refreshInterval: 60000 });
    return { paused: Boolean(data?.paused), status: data, loaded: Boolean(data), refresh };
}

async function turnOff(refresh) {
    const r = await Swal.fire({
        title: '¿Apagar todo el sistema?',
        html: `
            <div style="text-align:left;font-size:14px;line-height:1.5">
                Se <b>pausan ya</b> todas las campañas de Meta y LinkedIn y, mientras esté apagado:
                <ul style="margin:8px 0 0 18px;padding:0">
                    <li>No corre ninguna tarea programada (pauta del lunes, SEO, escucha social, métricas…).</li>
                    <li>No se usa la inteligencia artificial (Gemini).</li>
                    <li>No se crean ni se activan anuncios.</li>
                    <li>No se procesan las visitas de la web.</li>
                </ul>
                <p style="margin:10px 0 0">Al encenderlo de nuevo las campañas siguen pausadas hasta que las actives o llegue la pauta del lunes.</p>
            </div>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, apagar todo',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#b91c1c',
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: () => systemService.setPaused(true).catch((e) => {
            Swal.showValidationMessage(e?.message || 'No se pudo apagar el sistema.');
        }),
    });
    if (!r.isConfirmed || !r.value) return;
    refresh();
    const res = r.value.last_pause_result || {};
    const failed = res.failed || 0;
    await Swal.fire({
        icon: failed ? 'warning' : 'success',
        title: 'Sistema apagado',
        html: `Campañas pausadas: <b>${(res.paused || 0) + (res.swept_meta_adsets || 0)}</b>.` +
            (failed
                ? `<br><br>${failed} no se pudieron pausar (${(res.failed_ids || []).join(', ')}). Revísalas a mano en Meta / LinkedIn.`
                : ''),
    });
}

async function turnOn(refresh) {
    const r = await Swal.fire({
        title: '¿Encender el sistema?',
        text: 'Vuelven a correr las tareas programadas y la IA. Las campañas siguen pausadas hasta que las actives o llegue la pauta del lunes.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Encender',
        cancelButtonText: 'Cancelar',
        showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        preConfirm: () => systemService.setPaused(false).catch((e) => {
            Swal.showValidationMessage(e?.message || 'No se pudo encender el sistema.');
        }),
    });
    if (r.isConfirmed && r.value) refresh();
}

// Botón de la barra lateral
export function SystemPowerButton() {
    const { paused, loaded, refresh } = useSystemPause();
    const [busy, setBusy] = useState(false);
    if (!loaded) return null;

    const onClick = async () => {
        setBusy(true);
        try {
            await (paused ? turnOn(refresh) : turnOff(refresh));
        } finally {
            setBusy(false);
        }
    };

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            className={`w-full flex items-center justify-center gap-2 min-h-11 px-3 rounded-lg border text-[13px] font-semibold cursor-pointer disabled:opacity-60 ${
                paused
                    ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-700'
                    : 'bg-transparent border-red-500/60 text-red-300 hover:bg-red-950 hover:text-red-200'
            }`}
        >
            <span aria-hidden="true">⏻</span>
            {paused ? 'Encender sistema' : 'Apagar sistema'}
        </button>
    );
}

// Aviso arriba de cada página mientras el sistema está apagado
export function SystemPausedBanner() {
    const { paused, status } = useSystemPause();
    if (!paused) return null;
    return (
        <div role="status" className="bg-red-700 text-white px-5 md:px-8 py-2.5 text-sm font-medium flex flex-wrap items-center gap-x-2">
            <span aria-hidden="true">⏻</span>
            <span>Sistema apagado: no se ejecuta nada que genere cobros (tareas, IA, anuncios).</span>
            {status?.paused_at && (
                <span className="text-red-100 font-normal" suppressHydrationWarning>
                    Desde {new Date(status.paused_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}.
                </span>
            )}
        </div>
    );
}
