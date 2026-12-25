export const Shield = ({ text, className = '' }: { text: string | number; className?: string }) => (
	<svg viewBox="0 0 24 26" className={`shield ${className}`} aria-hidden="true">
		<path d="M12 1.5c-2 1.6-4.4 2-7 1.2L2 6.2c1.6 3 .2 5-.3 7.8C1 19 6 21.5 12 24.5c6-3 11-5.5 10.3-10.5-.5-2.8-1.9-4.8-.3-7.8l-3-3.5c-2.6.8-5 .4-7-1.2z" />
		<text x="12" y="17.5">{text}</text>
	</svg>
);
