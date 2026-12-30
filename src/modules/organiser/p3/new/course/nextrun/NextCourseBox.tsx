// "Next course starts <date>, price" on the public course page, while the run on now is still going.
interface NextCourse { date: string; /** "" = no price to show. */ price: string }

export function NextCourseBox({ date, price }: NextCourse) {
  return (
    <div className="rounded-[14px] border-2 px-3 py-[10px] text-center" data-testid="course-next" style={{ borderColor: 'hsl(var(--bento-accent))' }}>
      <p className="text-[15px] font-black leading-snug" style={{ color: 'hsl(var(--bento-fg))' }}>Next course starts {date}{price && <>, &pound;{price}</>}</p>
    </div>
  );
}
