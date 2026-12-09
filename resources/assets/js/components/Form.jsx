import React from 'react';
 
const Form = ({ onSubmit, children, noValidate }) => (
	<form className="space-y-8" onSubmit={onSubmit} noValidate={noValidate}>
		{children}
	</form>
);

export default Form;