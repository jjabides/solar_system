
class GPUTimer {
    #query = null
    #ended = false

    constructor(gl) {
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')

        gl.flush()
        this.#query = gl.createQuery()
        gl.beginQuery(ext.TIME_ELAPSED_EXT, this.#query)
    }

    dispose(gl) {
        gl.deleteQuery(this.#query)
        this.#query = null
    }

    end(gl) {
        if(this.#ended) {
            return
        }

        this.#ended = true

        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        gl.flush()
    }

    getResult(gl) {
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
        const available = gl.getQueryParameter(this.#query, gl.QUERY_RESULT_AVAILABLE)
        const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT)

        if (available && !disjoint) {
            const ns = gl.getQueryParameter(this.#query, gl.QUERY_RESULT)

            // Convert nanoseconds to milliseconds
            return ns / 1000000
        } else if (disjoint) {
            return -1
        }

        return null
    }
}

class OcclusionQuery {
    #query = null
    #ended = false

    constructor(gl) {
        this.#query = gl.createQuery()
        gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, this.#query)
    }

    dispose(gl) {
        gl.deleteQuery(this.#query)
        this.#query = null
    }

    end(gl) {
        if (this.#ended) {
            return
        }

        gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
        this.#ended = true
    }

    getResult(gl) {
        if (!this.#ended) {
            return null
        }
        
        const available = gl.getQueryParameter(this.#query, gl.QUERY_RESULT_AVAILABLE)
        if (!available) {
            return null
        }

        return gl.getQueryParameter(this.#query, gl.QUERY_RESULT)
    }
}

export { GPUTimer, OcclusionQuery }