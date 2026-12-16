import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useForm, usePage } from '@inertiajs/react';
import { useMediaQuery } from 'react-responsive';
import { vi } from 'vitest';
import RiserStackForm, { centerDragPreviewOverCursor, getDragCollision } from './RiserStackForm';

const { postSpy, putSpy } = vi.hoisted(() => ({ postSpy: vi.fn(), putSpy: vi.fn() }));

describe('riser stack drag collision', () => {
	it('uses a spot’s current rectangle after the page scrolls', () => {
		const node = document.createElement('div');
		vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 20, 20));
		const spot = {
			id: 'spot-1',
			key: 'spot-1',
			data: {current: {}},
			disabled: false,
			node: {current: node},
			rect: {current: null},
		};
		const collisions = getDragCollision({
			active: {id: 'singer-1', data: {current: {}}, rect: {current: {initial: null, translated: null}}},
			collisionRect: {top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0},
			pointerCoordinates: {x: 20, y: 20},
			droppableContainers: [spot],
			droppableRects: new Map([['spot-1', {x: 100, y: 100, top: 100, left: 100, right: 120, bottom: 120, width: 20, height: 20}]]),
		});

		expect(collisions.map(collision => collision.id)).toEqual(['spot-1']);
	});
});

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn(), usePage: vi.fn() }));
vi.mock('react-responsive', () => ({ useMediaQuery: vi.fn() }));
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('section', null, children) };
});
vi.mock('../../components/inputs/Label', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ label, forInput }) => React.createElement('label', { htmlFor: forInput }, label),
	};
});
vi.mock('../../components/inputs/TextInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Error', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/inputs/Help', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/inputs/ButtonLinkV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ href, children }) => React.createElement('a', { href }, children) };
});
vi.mock('../../components/inputs/ButtonV2', async () => {
	const React = await vi.importActual('react');
	return {
		default: React.forwardRef(({ children, ...props }, ref) =>
			React.createElement('button', { ...props, ref }, children)
		),
	};
});
vi.mock('../../components/inputs/DetailToggle', async () => {
	const React = await vi.importActual('react');
	return { default: ({ label }) => React.createElement('div', null, label) };
});
vi.mock('../../components/RiserStack/RiserStackEditor', async () => {
	const React = await vi.importActual('react');
	return { default: () => React.createElement('div', null, 'Riser stack editor') };
});
vi.mock('../../components/FormFooter', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name.replace(/\./g, '/')}` }) }));
vi.mock('../../hooks/useMetricImperialPreference', () => ({ default: () => false }));

const renderRiserStackForm = ({
	stack = null,
	singers = [],
	voiceParts = [],
	roles = [],
	ensembles = [{ id: 7, name: 'Choir A' }, { id: 8, name: 'Choir B' }],
} = {}) =>
	render(
		<RiserStackForm
			stack={stack}
			voiceParts={voiceParts}
			singers={singers}
			roles={roles}
			ensembles={ensembles}
		/>,
	);

const renderLayoutForm = props => {
	const result = renderRiserStackForm(props);

	fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));

	return result;
};

const getHoldingAreaSingerNames = () =>
	within(screen.getByLabelText('Holding Area'))
		.getAllByRole('button', { hidden: true })
		.map(button => button.textContent.trim());

const singers = [
	{
		id: 1,
		user: { name: 'Ada Zulu', first_name: 'Ada', last_name: 'Zulu', height: 170, avatar_url: '' },
		enrolments: [{ voice_part_id: 1, ensemble_id: 7 }],
		roles: [{ id: 11, name: 'Admin' }],
	},
	{
		id: 2,
		user: { name: 'Bea Alpha', first_name: 'Bea', last_name: 'Alpha', height: 155, avatar_url: '' },
		enrolments: [{ voice_part_id: 2, ensemble_id: 8 }],
		roles: [{ id: 12, name: 'Music Team' }],
	},
	{
		id: 3,
		user: { name: 'Cleo Beta', first_name: 'Cleo', last_name: 'Beta', height: Number.NaN, avatar_url: '' },
		enrolments: [{ voice_part_id: 1, ensemble_id: 7 }],
		roles: [{ id: 12, name: 'Music Team' }],
	},
];

const voiceParts = [
	{ id: 1, title: 'Soprano', colour: 'rose' },
	{ id: 2, title: 'Alto', colour: 'blue' },
];

const roles = [
	{ id: 11, name: 'Admin' },
	{ id: 12, name: 'Music Team' },
];

describe('RiserStackForm', () => {
	beforeEach(() => {
		postSpy.mockReset();
		putSpy.mockReset();
		useMediaQuery.mockReturnValue(true);
		usePage.mockReturnValue({ props: { user: { id: 1 } } });
		useForm.mockImplementation(initialData => {
			const [data, setData] = React.useState(initialData);

			return {
				data,
				setData: (key, value) => setData(current => ({ ...current, [key]: value })),
				post: postSpy,
				put: putSpy,
				processing: false,
				errors: {},
			};
		});
	});

	it('centers the drag preview under the pointer independently of the holding row width', () => {
		expect(centerDragPreviewOverCursor({
			activatorEvent: {clientX: 130, clientY: 45},
			activeNodeRect: {left: 10, top: 20, width: 420, height: 52},
			overlayNodeRect: {width: 72, height: 72},
			transform: {x: 50, y: 25},
		})).toEqual({x: 134, y: 14});
	});

	it('filters holding-area singers by name', () => {
		renderLayoutForm({ singers, voiceParts });

		fireEvent.change(screen.getAllByRole('searchbox', { name: 'Search singers by name' })[0], {
			target: { value: 'bea' },
		});

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha']);
	});


	it('sorts holding-area singers by first name by default', () => {
		renderLayoutForm({ singers: [...singers].reverse(), voiceParts });

		expect(getHoldingAreaSingerNames()).toEqual(['Ada Zulu', 'Bea Alpha', 'Cleo Beta']);
	});

	it('filters holding-area singers by voice part using the add-filter control', () => {
		renderLayoutForm({ singers, voiceParts });

		fireEvent.click(screen.getByRole('button', { name: /Add filter/i }));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Voice Part' }));
		fireEvent.click(screen.getByLabelText('Alto'));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha']);
		expect(screen.getByRole('button', { name: /Voice Part: Alto/ })).not.toBeNull();
	});

	it('filters holding-area singers by ensemble using the add-filter control', () => {
		renderLayoutForm({ singers, voiceParts });

		fireEvent.click(screen.getByRole('button', { name: /Add filter/i }));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Ensemble' }));
		fireEvent.click(
			within(screen.getByRole('group', { name: 'Ensemble values' })).getByLabelText('Choir B')
		);
		fireEvent.click(screen.getByRole('menuitem', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha']);
		expect(screen.getByRole('button', { name: /Ensemble: Choir B/ })).not.toBeNull();
	});

	it('filters holding-area singers by role using the add-filter control', () => {
		renderLayoutForm({ singers, voiceParts, roles });

		fireEvent.click(screen.getByRole('button', { name: /Add filter/i }));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Role' }));
		fireEvent.click(screen.getByLabelText('Admin'));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Ada Zulu']);
		expect(screen.getByRole('button', { name: /Role: Admin/ })).not.toBeNull();
	});

	it('shows all tenant ensembles when the singers belong to only one ensemble', () => {
		const singersInOneEnsemble = singers.map(singer => ({
			...singer,
			enrolments: singer.enrolments.map(enrolment => ({ ...enrolment, ensemble_id: 7 })),
		}));
		renderLayoutForm({
			singers: singersInOneEnsemble,
			voiceParts,
			ensembles: [
				{ id: 7, name: 'Choir A' },
				{ id: 8, name: 'Choir B' },
				{ id: 9, name: 'Choir C' },
			],
		});

		fireEvent.click(screen.getByRole('button', { name: /Add filter/i }));
		fireEvent.click(screen.getByRole('menuitem', { name: 'Ensemble' }));

		const ensembleValues = within(screen.getByRole('group', { name: 'Ensemble values' }));

		expect(ensembleValues.getByLabelText('Choir A')).not.toBeNull();
		expect(ensembleValues.getByLabelText('Choir B')).not.toBeNull();
		expect(ensembleValues.getByLabelText('Choir C')).not.toBeNull();
	});

	it('omits the ensemble filter when the tenant has only one ensemble', () => {
		renderLayoutForm({ singers, voiceParts, ensembles: [{ id: 7, name: 'Choir A' }] });

		fireEvent.click(screen.getByRole('button', { name: /Add filter/i }));

		expect(screen.queryByRole('menuitem', { name: 'Ensemble' })).toBeNull();
	});

	it('sorts holding-area singers by height, putting missing heights last', () => {
		renderLayoutForm({ singers, voiceParts });

		fireEvent.click(screen.getByRole('button', { name: 'Sort: First Name' }));
		fireEvent.click(screen.getByLabelText('Height'));

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha', 'Ada Zulu', 'Cleo Beta']);
	});

	it('sorts holding-area singers by last name', () => {
		renderLayoutForm({ singers, voiceParts });

		fireEvent.click(screen.getByRole('button', { name: 'Sort: First Name' }));
		fireEvent.click(screen.getByLabelText('Last Name'));

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha', 'Cleo Beta', 'Ada Zulu']);
	});

	it('applies voice-part filters from the mobile filter drawer', async () => {
		useMediaQuery.mockReturnValue(false);
		renderLayoutForm({ singers, voiceParts });

		fireEvent.click(screen.getByRole('button', { name: 'Filter singers' }));
		fireEvent.click(await screen.findByLabelText('Soprano'));
		fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Ada Zulu', 'Cleo Beta']);
	});

	it('applies ensemble and role filters from the mobile filter drawer', async () => {
		useMediaQuery.mockReturnValue(false);
		renderLayoutForm({ singers, voiceParts, roles });

		fireEvent.click(screen.getByRole('button', { name: 'Filter singers' }));
		fireEvent.click(await within(await screen.findByRole('dialog')).findByLabelText('Choir B'));
		fireEvent.click(screen.getByLabelText('Music Team'));
		fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Bea Alpha']);
	});

	it('uses the mobile filter rail on desktop and stages filter changes until Apply', async () => {
		renderLayoutForm({ singers, voiceParts });

		expect(screen.getByTestId('mobile-index-table-controls').className).not.toContain('lg:hidden');
		expect(screen.getByTestId('desktop-index-table-controls').className).not.toContain('lg:flex');
		expect(
			within(screen.getByTestId('mobile-index-table-controls'))
				.getByRole('searchbox', { name: 'Search singers by name' })
				.parentElement.className
		).toContain('flex-1');

		fireEvent.click(screen.getByRole('button', { name: 'Filter singers' }));

		expect(await screen.findByRole('dialog')).toBeTruthy();
		fireEvent.click(await screen.findByLabelText('Soprano'));

		expect(getHoldingAreaSingerNames()).toEqual(['Ada Zulu', 'Bea Alpha', 'Cleo Beta']);

		fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

		expect(getHoldingAreaSingerNames()).toEqual(['Ada Zulu', 'Cleo Beta']);
	});

	it('groups the title and ensembles under Details and layout controls under Layout', () => {
		renderRiserStackForm();

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).textContent).toContain('Riser Stack Title');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).textContent).toContain('Choir A');
		expect(screen.queryByRole('tabpanel', { name: 'Layout' })).toBeNull();

		fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));

		expect(screen.getByRole('tab', { name: 'Layout' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tabpanel', { name: 'Layout' }).textContent).toContain('Rows');
		expect(screen.getByRole('tabpanel', { name: 'Layout' }).textContent).toContain('Riser stack editor');
		expect(screen.getByLabelText('Holding Area')).not.toBeNull();
	});

	it('opens Layout when layout fields have validation errors', () => {
		postSpy.mockImplementation((_url, options) => options.onError({ rows: 'Invalid rows' }));
		const { container } = renderRiserStackForm();

		fireEvent.submit(container.querySelector('form'));

		expect(screen.getByRole('tab', { name: 'Layout' }).getAttribute('aria-selected')).toBe('true');
	});

	it('opens Details when ensemble fields have validation errors', () => {
		postSpy.mockImplementation((_url, options) => options.onError({ 'ensembles.0': 'Invalid ensemble' }));
		const { container } = renderRiserStackForm();

		fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));
		fireEvent.submit(container.querySelector('form'));

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
	});
});