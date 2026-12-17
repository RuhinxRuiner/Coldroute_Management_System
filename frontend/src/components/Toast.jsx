import { useCallback, useRef, useState } from "react";

// const [toast, show] = useToast();   show("Saved") ... render {toast} once on the page.
export function useToast() {
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  const show = useCallback((text, kind = "ok") => {
    clearTimeout(timer.current);
    setMsg({ text, kind });
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  const node = msg ? <div className={`toast ${msg.kind}`}>{msg.text}</div> : null;
  return [node, show];
}
