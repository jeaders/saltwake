import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { connectPhone, seat, type Invite, type Status } from "../game/phone";
import type { Game } from "../game/engine";
import type { GameMode } from "../game/voyage";

declare const __PHONE_RELAY__: string | false;
export const usePhone = __PHONE_RELAY__ ? useController : () => null;

function useController(game: Game | null, saved: boolean, scores: boolean, setMode: (m: GameMode) => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const session = useRef<ReturnType<typeof connectPhone> | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [invite, setInvite] = useState<Invite>();
  const [badImage, setBadImage] = useState(false);

  function close() {
    session.current?.close();
    setStatus("idle");
    dialog.current?.close();
  }
  function connect() {
    if (!game || !__PHONE_RELAY__) return;
    session.current?.close("error");
    setBadImage(false);
    game.input.onGesture?.();
    session.current = connectPhone(game, __PHONE_RELAY__, setMode, (state, details) => {
      if (state === "idle" || state === "error") session.current = null;
      setStatus(state);
      setInvite(details);
      if (state === "paired" || state === "idle") dialog.current?.close();
    });
    session.current.refresh(saved, scores);
  }

  useLayoutEffect(() => { session.current?.refresh(saved, scores); });
  useEffect(() => {
    window.addEventListener("pagehide", close);
    return () => { window.removeEventListener("pagehide", close); close(); };
  }, [game]);

  const ready = status === "paired";
  const failed = status === "error" || (status === "waiting" && !invite?.code && (!invite?.qr || badImage));
  const lost = status === "lost";
  return <>
    <button aria-haspopup="dialog" onKeyDown={e => { if (["Enter", "Space", "Tab"].includes(e.code)) e.stopPropagation(); }} onClick={() => dialog.current?.showModal()}
      className="btn btn-ghost inline-flex items-center justify-center gap-2 !px-4 !py-2 text-sm"
      style={{ color: lost || failed ? "#ffd36b" : seat.playerColor, borderColor: "currentColor" }}>
      <svg aria-hidden="true" width="15" height="21" viewBox="0 0 16 22" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="1.5" y="1" width="13" height="20" rx="3"/><path d="M6 18h4"/>
      </svg>
      <span role="status">{ready ? seat.playerLabel + " · Connesso" : lost ? seat.playerLabel + " · Riconnessione…" :
        failed ? "Telefono · Riprova" : "Gioca con il telefono"}</span>
    </button>
    <dialog ref={dialog} aria-labelledby="phone-title" data-block-gamekeys
      className="glass m-auto w-[min(92vw,420px)] p-6 text-center text-[#fff4dc] backdrop:bg-[#040e1a]/80"
      onKeyDown={e => e.stopPropagation()} onCancel={() => { if (!ready && !lost) close(); }}>
      <div className="flex flex-col items-center gap-4">
        <span className="text-sm font-semibold tracking-widest" style={{ color: seat.playerColor }}>{seat.playerLabel}</span>
        <h2 id="phone-title" className="title-grad text-3xl font-bold" aria-live="polite">
          {failed ? "Connessione non riuscita" : ready ? "Telefono connesso" : lost ? "Connessione interrotta" :
            status === "connecting" ? "Connessione in corso…" : status === "waiting" ? "Collega il telefono" : "Il telefono al timone"}
        </h2>
        {status === "waiting" && !failed && <>
          {invite?.qr && !badImage && <img className="w-[min(60vw,34vh,260px)] rounded-xl bg-white p-3"
            alt="Codice QR per il telefono" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(invite.qr)}
            onError={() => setBadImage(true)} />}
          {invite?.code && <div>ENTER CODE · <b className="text-xl tracking-widest text-[#ffd36b]">{invite.code}</b></div>}
          {invite?.qr && !badImage
            ? <p>Inquadra il QR con la fotocamera e scegli <b>Join in your browser</b>. Premi <b>Play</b> o <b>Skip</b>.</p>
            : <p>Apri Controller+ sul telefono, scegli <b>ENTER CODE</b> e digita il codice.</p>}
        </>}
        {(status === "idle" || failed) && <>
          <p>{failed ? "Verifica la rete o continua con i comandi locali." : "Scansiona il codice sul computer e gioca dal browser del telefono. Non serve installare nulla."}</p>
          <p className="text-sm text-[#fff4dc]/80">Solo se accetti, Controller+ ({__PHONE_RELAY__ === "loopback" ? "test locale" : "controller.plus"}) inoltra i comandi e i pulsanti da mostrare. Chi ha il codice può giocare. La pagina sul telefono può raccogliere statistiche di utilizzo.</p>
          <button className="btn btn-primary w-full" onClick={connect}>{failed ? "Riprova" : "Connetti con Controller+"}</button>
        </>}
        {lost && <p>Riapri la stessa scheda sul telefono. Il posto resta riservato per alcuni minuti.</p>}
        {(ready || lost) && <button className="btn btn-primary w-full" onClick={() => dialog.current?.close()}>Torna al gioco</button>}
        <button className="btn btn-ghost w-full" onClick={close}>{ready || lost ? "Disconnetti" : "Annulla"}</button>
      </div>
    </dialog>
  </>;
}
