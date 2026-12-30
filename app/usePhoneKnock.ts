"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { detectKnock, initialKnock } from "@/lib/knock";

type MotionAPI = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

function axes(a: DeviceMotionEventAcceleration | null) {
  if (!a || ![a.x, a.y, a.z].some(Number.isFinite)) return;
  return { x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0 };
}

export function usePhoneKnock(
  door: RefObject<HTMLButtonElement | null>,
  enabled: boolean,
  onKnock: () => void,
) {
  const [permission, setPermission] = useState<PermissionState>();
  const [receiving, setReceiving] = useState(false);
  const latest = useRef(onKnock);
  useEffect(() => {
    latest.current = onKnock;
  }, [onKnock]);

  useEffect(() => {
    const target = door.current;
    if (!enabled || !target || permission === "denied") return;
    if (!navigator.maxTouchPoints || !window.IntersectionObserver) return;
    if (
      !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
      (!window.matchMedia?.("(pointer: coarse)").matches ||
        window.matchMedia("(any-pointer: fine)").matches)
    )
      return;
    const api = window.DeviceMotionEvent as MotionAPI | undefined;

    // 최신 크롬은 허락 없이도 값이 오는데 requestPermission이 함께 있다.
    // 먼저 들어 보고, 1.2초 동안 값이 없을 때만 허락 단추를 보인다.
    let ask: ReturnType<typeof setTimeout> | undefined;
    let heard = false;
    let disposed = false;
    let visible = false;
    let listening = false;
    let state = initialKnock;
    function motion(event: DeviceMotionEvent) {
      const value =
        axes(event.acceleration) ?? axes(event.accelerationIncludingGravity);
      if (!value) {
        if (state !== initialKnock) setReceiving(false);
        state = initialKnock;
        return;
      }
      if (!heard) {
        heard = true;
        clearTimeout(ask);
        setPermission((now) => (now === "prompt" ? undefined : now));
      }
      if (state === initialKnock) setReceiving(true);
      state = detectKnock(state, { ...value, t: event.timeStamp });
      if (state.knocked) {
        stop();
        latest.current();
      }
    }
    function stop() {
      window.removeEventListener("devicemotion", motion);
      listening = false;
      state = initialKnock;
      setReceiving(false);
    }
    function sync() {
      if (
        !visible ||
        document.hidden ||
        document.querySelector("dialog[open]")
      ) {
        stop();
      } else if (!listening) {
        listening = true;
        window.addEventListener("devicemotion", motion);
        if (typeof api?.requestPermission === "function" && !permission)
          ask ??= setTimeout(() => {
            if (!heard && !disposed) setPermission("prompt");
          }, 1200);
      }
    }
    const observer = new window.IntersectionObserver((entries) => {
      if (disposed) return;
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(target);
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("toggle", sync, true);
    return () => {
      disposed = true;
      clearTimeout(ask);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("toggle", sync, true);
      stop();
    };
  }, [enabled, door, permission]);

  async function request() {
    const api = window.DeviceMotionEvent as MotionAPI;
    try {
      setPermission(
        (await api.requestPermission?.()) === "granted" ? "granted" : "denied",
      );
    } catch {
      setPermission("denied");
    }
  }

  return {
    request: enabled && permission === "prompt" ? request : undefined,
    receiving: enabled && receiving,
  };
}
