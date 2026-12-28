import { useEffect, useState } from "react";
export default function Storage() {
  const [message, show] = useState("Storage estimate unavailable");
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then(({ usage = 0, quota = 0 }) => {
        const free = (quota - usage) / 1048576;
        show(
          Math.round(usage / 1048576) +
            " MB used · " +
            Math.floor(free) +
            " MB available" +
            (free < 300
              ? " · Low storage. Export media before continuing."
              : ""),
        );
      })
      .catch(() => {});
  }, []);
  return <p>{message}</p>;
}
