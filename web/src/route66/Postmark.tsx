import { wallTime } from '../format';

export function Postmark({ when }: { when: number }) {
	const [day, month, time] = wallTime(when, false).split(' ');
	return (
		<svg className="postmark" viewBox="0 0 96 60" role="img" aria-label={wallTime(when)}>
			<g fill="none" stroke="currentColor">
				<circle cx="30" cy="30" r="26" strokeWidth="2.2" />
				<circle cx="30" cy="30" r="20.5" />
				<path d="M58 18q6-5 12 0t12 0 12 0M59 26q6-5 12 0t12 0 12 0M59 34q6-5 12 0t12 0 12 0M58 42q6-5 12 0t12 0 12 0" strokeWidth="1.7" />
			</g>
			<text x="30" y="29">{day}{month}</text>
			<text x="30" y="41">{time}</text>
		</svg>
	);
}
