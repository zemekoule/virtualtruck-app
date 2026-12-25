import { Link, Navigate, useSearchParams } from 'react-router';
import { fmt, plural, useGame } from '../format';
import { driveRunning, fines } from '../jobText';
import { PlaceLegend, PlaceList } from '../places';
import { dayText, placesOf, roadTripDays, selectedDays } from '../roadTrip';
import { VehicleNav } from '../VehicleNav';

export function RoadTrip() {
	const { data, f } = useGame();
	const [search, setSearch] = useSearchParams();
	if (data.game !== 'ats') return <Navigate to={`/${data.game}/zakazky`} replace />;
	const days = roadTripDays(data.drives);
	const selected = days.map(d => d.id).filter(id => selectedDays(search).includes(id));
	const select = (ids: string[]) => setSearch(ids.length ? { dny: ids.join(',') } : {}, { replace: true });
	const toggle = (id: string) => select(selected.includes(id) ? selected.filter(s => s !== id) : [...selected, id]);

	return (
		<main className="page">
			<VehicleNav kind="car" />
			<h1>Road trip</h1>
			<p className="muted lead">Jízdy autem mimo zakázky po dnech. Kliknutím na den otevřeš jeho mapu, zaškrtnutím ukážeš na mapě víc dnů najednou.</p>
			<div className="toolbar road-trip-toolbar">
				{selected.length
					? <>
						<Link to={`mapa?dny=${selected.join(',')}`} className="primary-button">Zobrazit na mapě: {fmt(selected.length)} {plural(selected.length, 'den', 'dny', 'dnů')}</Link>
						<button type="button" className="secondary-button" onClick={() => select([])}>Zrušit výběr</button>
					</>
					: <button type="button" className="primary-button" disabled>Zobrazit na mapě</button>}
			</div>
			<div className="table-wrap">
				<table className="jobs">
					<thead>
						<tr><th><span className="sr-only">Vybrat</span></th><th>Den</th><th>Trasy a objevená místa</th><th>Auto</th><th className="num">{f.units.distance}</th><th className="num">Objevy</th><th className="num">Pokuty</th></tr>
					</thead>
					<tbody>
						{days.map(({ id, drives }) => {
							const fined = drives.reduce((s, d) => s + fines(d), 0);
							const places = placesOf(drives);
							return (
								<tr key={id}>
									<td className="check"><input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} aria-label={dayText(id)} /></td>
									<td className="nowrap">
										<Link to={`mapa?dny=${id}`} className="route day-name">{dayText(id)}</Link>
										{drives.some(driveRunning) && <div><span className="pill accent">Probíhá</span></div>}
									</td>
									<td>
										{[...new Set(drives.map(d => `${f.city(d.telemetry.src_city)} → ${f.city(d.telemetry.dst_city)}`))].join(' · ')}
										{places.length > 0 && <PlaceList places={places} />}
									</td>
									<td className="muted-strong">{[...new Set(drives.map(d => f.truck(d.truck)))].join(', ')}</td>
									<td className="num">{f.dist(drives.reduce((s, d) => s + d.km, 0))}</td>
									<td className="num strong">{places.length || ''}</td>
									<td className="num bad">{fined ? f.money(fined) : ''}</td>
								</tr>
							);
						})}
						{!days.length && <tr><td colSpan={7} className="muted">Zatím žádná jízda autem mimo zakázku.</td></tr>}
					</tbody>
				</table>
			</div>
			{data.drives.some(d => d.places?.length) && <PlaceLegend />}
		</main>
	);
}
