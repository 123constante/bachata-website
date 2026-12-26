import './bringBack.css';

/** The same one picture the email carries. A picture that does not load leaves a cream block. */
export const FaceWall = ({ src, alt }: { src: string; alt: string }) => (
  <div className="bb-wall"><img src={src} alt={alt} /></div>
);
