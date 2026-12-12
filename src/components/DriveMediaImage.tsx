import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../supabase/config/index.ts';

interface DriveMediaImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
}

/**
 * Renders public or draft Google Drive media URLs cleanly.
 * Public assets load directly via <img src>; if a draft/unpublished Drive asset
 * returns 404 to an unauthenticated <img> request, it transparently retries with
 * the verified Admin Bearer session token.
 */
export const DriveMediaImage: React.FC<DriveMediaImageProps> = ({
  src,
  onError,
  alt = '',
  ...rest
}) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(src);
  const authAttemptedRef = useRef(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    authAttemptedRef.current = false;
    setResolvedSrc(src);
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [src]);

  const handleImageError = async (event: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (
      !authAttemptedRef.current &&
      src &&
      src.includes('/functions/v1/drive-media')
    ) {
      authAttemptedRef.current = true;
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          const res = await fetch(src, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          if (res.ok) {
            const blob = await res.blob();
            if (objectUrlRef.current) {
              URL.revokeObjectURL(objectUrlRef.current);
            }
            const nextUrl = URL.createObjectURL(blob);
            objectUrlRef.current = nextUrl;
            setResolvedSrc(nextUrl);
            return;
          }
        }
      } catch {
        // Fall through to caller onError
      }
    }
    onError?.(event);
  };

  return <img {...rest} src={resolvedSrc} alt={alt} onError={handleImageError} />;
};
