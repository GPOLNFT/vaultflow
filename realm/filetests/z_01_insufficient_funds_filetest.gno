// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_01_insufficient_funds
package z_01_insufficient_funds

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 100}})
	vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")
}

// Error:
// vaultflow: insufficient ugnot sent (got 100, need 500)
