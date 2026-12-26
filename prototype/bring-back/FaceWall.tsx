import { Fragment } from 'react';
import './bringBack.css';

/** The wall from the email: public teacher and DJ photos with one empty "You?" square. */
export const FaceWall = ({ faces, count = 11, spot = 9 }: { faces: string[]; count?: number; spot?: number }) => (
  <div className="bb-wall" aria-hidden="true">
    {faces.slice(0, count).map((src, i) => (
      <Fragment key={src}>
        {i === spot && <div className="bb-you">YOU?</div>}
        <img src={src} alt="" />
      </Fragment>
    ))}
  </div>
);
