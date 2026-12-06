let time;
const
	dom = require( '../utils/dom' ),
	mwSetup = require( '../utils/mw' ),
	jQuery = require( '../utils/jQuery' ),
	oo = require( '../utils/oo' ),
	sinon = require( 'sinon' );

/** @type {sinon.SinonSandbox} */ let sandbox;

QUnit.module( 'MobileFrontend time.js', {
	beforeEach: function () {
		sandbox = sinon.createSandbox();
		dom.setUp( sandbox, global );
		mwSetup.setUp( sandbox, global );
		jQuery.setUp( sandbox, global );
		oo.setUp( sandbox, global );
		time = require( '../../../resources/mobile.startup/time' );
	},
	afterEach: function () {
		jQuery.tearDown();
		sandbox.restore();
	}
} );

QUnit.test( 'timeAgo()', ( assert ) => {
	assert.propEqual( time.timeAgo( 40 ), {
		value: 40,
		unit: 'seconds'
	} );
	assert.propEqual( time.timeAgo( 149 ), {
		value: 2,
		unit: 'minutes'
	} );
	assert.propEqual( time.timeAgo( 150 ), {
		value: 3,
		unit: 'minutes'
	} );
	assert.propEqual( time.timeAgo( 7500 ), {
		value: 2,
		unit: 'hours'
	} );
	assert.propEqual( time.timeAgo( 90000 ), {
		value: 1,
		unit: 'days'
	} );
	assert.propEqual( time.timeAgo( 9000000 ), {
		value: 3,
		unit: 'months'
	} );
	assert.propEqual( time.timeAgo( 32000000 ), {
		value: 1,
		unit: 'years'
	} );
	assert.propEqual( time.timeAgo( 102000000 ), {
		value: 3,
		unit: 'years'
	} );
} );

QUnit.test( 'getRegistrationMessage() rounds down years', ( assert ) => {
	const nowMs = 1700000000 * 1000;
	const onePointEightYearsAgo = Math.floor( 1700000000 - ( 1.8 * 31536000 ) );
	sandbox.useFakeTimers( nowMs );
	const messageStub = sandbox.stub( global.mw, 'message' ).returns( {
		parse: () => 'Joined 1 year ago'
	} );
	sandbox.stub( global.mw.language, 'convertNumber' ).callsFake( ( n ) => String( n ) );

	time.getRegistrationMessage( String( onePointEightYearsAgo ), 'unknown' );

	assert.strictEqual(
		messageStub.calledWithExactly( 'mobile-frontend-joined-years', 'unknown', '1' ),
		true
	);
} );
