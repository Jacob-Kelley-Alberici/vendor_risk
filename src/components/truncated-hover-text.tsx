import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function TruncatedHoverText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const tooltipId = useId();
  const textRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;

    const measure = () => {
      setIsTruncated(element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [text]);

  const updatePosition = () => {
    const element = textRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    setPosition({
      left: Math.min(rect.left + rect.width / 2, window.innerWidth - 28),
      top: Math.max(rect.top - 10, 12),
    });
  };

  const openTooltip = () => {
    updatePosition();
    setIsOpen(true);
  };

  const closeTooltip = () => {
    setIsOpen(false);
  };

  return (
    <>
      <span
        ref={textRef}
        className={className}
        aria-label={text}
        aria-describedby={isOpen && isTruncated ? tooltipId : undefined}
        onMouseEnter={() => {
          if (!isTruncated) return;
          openTooltip();
        }}
        onMouseLeave={closeTooltip}
      >
        {text}
      </span>
      {isOpen && isTruncated
        ? createPortal(
            <div
              id={tooltipId}
              role="tooltip"
              className="floating-hover-tooltip"
              style={{
                left: position.left,
                top: position.top,
                transform: "translate(-50%, -100%)",
              }}
            >
              {text}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
