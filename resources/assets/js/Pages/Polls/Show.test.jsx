import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Show from './Show';

vi.mock('@inertiajs/react', () => ({
	useForm: () => ({ data: { option_ids: [] }, setData: vi.fn(), post: vi.fn(), processing: false, errors: {} }),
}));
vi.mock('../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../components/PageHeader/PageHeader', () => {
	const renderChildren = ({ children }) => <div>{children}</div>;

	return {
		PageHeader: renderChildren,
		PageHeaderActions: renderChildren,
		PageHeaderBreadcrumbs: () => null,
		PageHeaderContent: renderChildren,
		PageHeaderMeta: renderChildren,
		PageHeaderTitle: renderChildren,
		PageHeaderTitleRow: renderChildren,
	};
});
vi.mock('../../components/PageTopBar', () => ({
	__esModule: true,
	default: ({ children }) => <div>{children}</div>,
	PageActionsMenu: ({ children }) => <div>{children}</div>,
	PageTopNavigation: ({ children }) => <div>{children}</div>,
}));
vi.mock('../../components/ActionMenu/ActionMenuItem', () => ({ default: ({ children }) => <button>{children}</button> }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));
vi.mock('../../components/inputs/ButtonV2', () => ({ default: ({ children }) => <button>{children}</button> }));
vi.mock('../../components/FormWrapper', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../components/Form', () => ({ default: ({ children }) => <form>{children}</form> }));
vi.mock('../../components/FormSection', () => ({
	default: ({ title, children }) => (
		<section>
			<h2>{title}</h2>
			{children}
		</section>
	),
}));
vi.mock('../../components/FormFooter', () => ({ default: ({ children }) => <footer>{children}</footer> }));
vi.mock('../../components/inputs/Label', () => ({ default: ({ label }) => <label>{label}</label> }));
vi.mock('../../components/inputs/RadioGroup', () => ({ default: () => null }));
vi.mock('../../components/inputs/CheckboxGroup', () => ({ FancyCheckboxGroup: () => null }));
vi.mock('../../components/Icon', () => ({ default: () => null }));
vi.mock('../../components/DateTag', () => ({ default: () => null }));
vi.mock('../../components/Prose', () => ({ default: ({ content }) => <div>{content}</div> }));
vi.mock('../../components/PollOptionVoters', () => ({ default: () => null }));

const createProps = () => ({
	poll: {
		id: 1,
		title: 'Repertoire poll',
		description: 'Choose our next song.',
		close_at: null,
		is_closed: false,
		can_vote_multiple: false,
		is_anonymous: false,
		created_at: '2030-01-01T00:00:00Z',
		updated_at: '2030-01-02T00:00:00Z',
		options: [{ id: 1, label: 'Song A' }],
		ensembles: [],
		member_users: [],
		member_roles: [],
		member_voice_parts: [],
	},
});

describe('Polls/Show targeting summary', () => {
	it('shows all poll targeting tags immediately below the description', () => {
		const props = createProps();
		props.poll.ensembles = [{ id: 1, name: 'Chamber Choir' }];
		props.poll.member_users = [{ id: 2, name: 'Alex Singer' }];
		props.poll.member_roles = [{ id: 3, name: 'Section Leader' }];
		props.poll.member_voice_parts = [{ id: 4, title: 'Alto', colour: 'blue' }];

		render(<Show {...props} />);

		const sectionHeadings = screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent);
		expect(sectionHeadings.indexOf('Available to')).toBe(sectionHeadings.indexOf('Description') + 1);
		const availableToLabel = screen.getByText('Available to');
		const availableTo = availableToLabel.parentElement;
		expect(availableTo.textContent).toContain('Alex Singer');
		expect(availableTo.textContent).toContain('Section Leader');
		expect(availableTo.textContent).toContain('Alto');
		expect(availableTo.textContent).toContain('Chamber Choir');
		expect(availableTo.textContent.indexOf('Chamber Choir')).toBeLessThan(availableTo.textContent.indexOf('Alex Singer'));
	});

	it('states that an untargeted poll is available to all active members', () => {
		render(<Show {...createProps()} />);

		expect(screen.getByText('All active members')).toBeTruthy();
	});
});