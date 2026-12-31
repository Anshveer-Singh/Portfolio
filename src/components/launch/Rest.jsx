'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A box whose endless animations pause while it is off screen (launch.css, [data-rest]).
 * The attribute is absent on the server and on the first render here, and only this effect changes it.
 */
export default function Rest(props) {
  const box = useRef(null);
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => setRest(!es[es.length - 1].isIntersecting), { rootMargin: '80px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  return <div {...props} ref={box} data-rest={rest ? '' : undefined} />;
}
