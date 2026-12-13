# HTTP Monitoring Dashboard

A responsive web interface for monitoring and managing HTTP endpoints.
The frontend is built with **vanilla HTML, CSS, and JavaScript** and
communicates with the backend through the Fetch API.

The API contract is documented in
[`http-monitor.yaml`](http-monitor.yaml), using the OpenAPI 3.0.3
specification.

## Features

-   User registration through `POST /users`.
-   User login through `POST /login`.
-   Bearer-token authentication using the
    `Authorization: Bearer <token>` header.
-   Logout and session cleanup when an authenticated request returns
    `401 Unauthorized`.
-   Display of the user's monitored URLs through `GET /urls`.
-   Status indicators for `pending`, `up`, and `down` endpoints.
-   Display of each endpoint's monitoring interval, failure threshold,
    last check time, last HTTP status code, and consecutive failures.
-   Add a monitored URL through `POST /urls`.
-   Update the monitoring interval and failure threshold through
    `PATCH /urls/{id}`. The URL itself is not editable.
-   Refresh the monitored URL list.
-   Daily monitoring statistics through `GET /urls/{id}/statistics`.
-   Summary of total, successful, and failed checks, with a CSS-based
    bar chart.
-   Alert history through `GET /urls/{id}/alerts`.
-   User feedback for loading states, validation errors, API errors, and
    network failures.
-   Responsive layout for different screen sizes.

## Technology Stack

-   HTML5
-   CSS3
-   JavaScript (ES modules)
-   Fetch API
-   OpenAPI 3.0.3
-   Stoplight Prism (for the mock API server)

No frontend framework or UI component library is required.

## Requirements

-   A modern web browser with ES module support.
-   Node.js and npm/npx to run Stoplight Prism.
-   Python 3, or another static web server, to serve the frontend files.

## Getting Started

Run the following commands from the project root directory --- the
directory containing `index.html` and `http-monitor.yaml`.

### 1. Start the mock API server

Open a terminal in the project root and run:

``` bash
npx @stoplight/prism-cli mock http-monitor.yaml
```

Prism starts the mock API server at:

``` text
http://localhost:4010
```

The mock server returns example responses defined in the OpenAPI
contract. It is intended for frontend development and demonstration;
requests that create or update data may not be persisted between
requests.

### 2. Start the frontend web server

Open a second terminal in the same project directory.

**Windows PowerShell:**

``` powershell
py -m http.server 5500
```

**Linux / macOS:**

``` bash
python3 -m http.server 5500
```

Then open the following address in your browser:

``` text
http://localhost:5500
```

> Do not open `index.html` directly using a `file://` URL. The
> application uses JavaScript ES modules and must be served through a
> local web server.

### 3. Configure the API base URL

The default API base URL is configured in
[`js/config.js`](js/config.js):

``` javascript
export const DEFAULT_BASE_URL = 'http://localhost:4010';
```

You can also change the API base URL using the **Server Address** field
at the bottom of the dashboard and select **Save**. The selected value
is stored in the browser's `localStorage`.

Use **Reset to Default** to restore the default URL.

For the Prism mock server, use:

``` text
http://localhost:4010
```

If you are connecting the frontend to a separately running backend, set
this field to that backend's base URL (for example,
`http://localhost:8080` if the backend is listening on port `8080`).

## Input Validation

The frontend validates form inputs according to the API contract.

  -----------------------------------------------------------------------
  Field                               Validation rule
  ----------------------------------- -----------------------------------
  Username                            3--32 characters; English letters,
                                      digits, and underscores (`_`)

  Password                            8--64 characters

  URL                                 Must start with `http://` or
                                      `https://`

  Monitoring interval                 Integer between 30 and 300 seconds

  Failure threshold                   Integer between 0 and 100

  URLs per user                       Maximum of 20
  -----------------------------------------------------------------------

## API Endpoints Used

  -----------------------------------------------------------------------------------------
  Method                  Endpoint                                  Purpose
  ----------------------- ----------------------------------------- -----------------------
  `POST`                  `/users`                                  Register a user

  `POST`                  `/login`                                  Authenticate and obtain
                                                                    an access token

  `GET`                   `/urls`                                   Retrieve monitored URLs

  `POST`                  `/urls`                                   Add a monitored URL

  `PATCH`                 `/urls/{id}`                              Update monitoring
                                                                    settings

  `GET`                   `/urls/{id}/statistics?date=YYYY-MM-DD`   Retrieve daily
                                                                    statistics

  `GET`                   `/urls/{id}/alerts`                       Retrieve alerts for a
                                                                    monitored URL
  -----------------------------------------------------------------------------------------

Authenticated endpoints use the bearer token returned by the login
endpoint.

## Statistics and Alerts

-   The statistics date is sent using the `date` query parameter in
    `YYYY-MM-DD` format.
-   Daily statistics are based on the UTC time zone.
-   The dashboard displays an explicit empty-data state when no checks
    are available for the selected date.
-   Consecutive-failure detection and alert generation are handled by
    the backend. The frontend displays the alert data returned by the
    API.

## Project Structure

``` text
http-monitor-dashboard/
├── index.html           # Main page and application forms
├── http-monitor.yaml    # OpenAPI API contract
├── README.md            # Project documentation
├── css/
│   └── style.css        # Responsive layout and visual styles
└── js/
    ├── config.js        # Default API URL and saved configuration
    ├── api.js           # Fetch requests, authentication, and API errors
    ├── validate.js      # Client-side input validation
    └── app.js           # UI logic, event handlers, and rendering
```

## AI Assistance

ChatGPT was used as a support tool during testing, debugging, and
reviewing the application's behavior. It also assisted with reviewing
the project documentation. The submitted implementation should be
reviewed and understood by the student, who is responsible for the final
code and its behavior.

## Notes

-   The OpenAPI contract in `http-monitor.yaml` is the reference for the
    frontend's API requests and expected responses.
-   The mock server is useful for demonstrating the frontend
    independently of a production backend.
-   A mock server may return predefined example data and may not behave
    like a persistent backend.
