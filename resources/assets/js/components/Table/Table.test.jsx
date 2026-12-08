import React from 'react';
import { render, screen } from '@testing-library/react';
import { TableCell } from './Table';

test('renders compact and default cell content in table cells', () => {
	render(
		<table>
			<tbody>
				<tr>
					<TableCell compact>Compact cell</TableCell>
					<TableCell>Default cell</TableCell>
				</tr>
			</tbody>
		</table>
	);

	expect(screen.getByText('Compact cell').closest('td')).toBeTruthy();
	expect(screen.getByText('Default cell').closest('td')).toBeTruthy();
});